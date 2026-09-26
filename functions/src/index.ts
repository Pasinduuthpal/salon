import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import axios from "axios";

if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

interface InitiateBookingPayload {
  tenantId?: string;
  serviceId: string;
  staffId: string;
  startTimeIso: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  payDeposit?: boolean;
  notes?: string;
  channel?: "web" | "whatsapp" | "admin" | "walk-in";
}

/**
 * Derives a deterministic document key for slot isolation.
 * Format: lock_{staffId}_{normalizedIsoTime}
 */
export function getSlotLockKey(staffId: string, startTimeIso: string): string {
  const startTime = new Date(startTimeIso);
  const normalizedTimeKey = startTime.toISOString().replace(/[:.]/g, "-");
  return `lock_${staffId}_${normalizedTimeKey}`;
}

/**
 * Callable Cloud Function: Multi-Tenant Slot Hold & PayHere Hash Generator
 * Supports optional upfront deposits (e.g., 500 LKR) or instant bookings.
 */
export const initiateDepositBooking = onCall(
  { secrets: ["PAYHERE_MERCHANT_ID", "PAYHERE_MERCHANT_SECRET"] },
  async (request) => {
    const data: InitiateBookingPayload = request.data;
    const {
      tenantId = "royal-salon",
      serviceId,
      staffId,
      startTimeIso,
      customerName,
      customerPhone,
      customerEmail = "customer@gmail.com",
      payDeposit = true,
      notes = "",
      channel = "web",
    } = data;

    if (!serviceId || !staffId || !startTimeIso || !customerName || !customerPhone) {
      throw new HttpsError("invalid-argument", "Required reservation attributes missing.");
    }

    const startTime = new Date(startTimeIso);
    if (isNaN(startTime.getTime())) {
      throw new HttpsError("invalid-argument", "Malformed start time timestamp.");
    }

    // 1. Fetch Tenant Document
    const tenantDocRef = db.doc(`tenants/${tenantId}`);
    const tenantSnap = await tenantDocRef.get();
    const tenantData = tenantSnap.exists ? tenantSnap.data() : null;

    const depositRequired = tenantData?.depositRequired ?? true;
    const tenantDepositAmount = Number(tenantData?.depositAmount ?? 500);
    const tenantName = tenantData?.name || "AURA Salon";

    // 2. Fetch Service Details
    const serviceDocRef = db.doc(`tenants/${tenantId}/services/${serviceId}`);
    let serviceSnap = await serviceDocRef.get();
    
    // Fallback to root services collection if not yet migrated in old DB
    if (!serviceSnap.exists) {
      serviceSnap = await db.collection("services").doc(serviceId).get();
    }

    const serviceData = serviceSnap.data();
    const durationMinutes = serviceData?.durationMinutes || 30;
    const totalServicePrice = serviceData?.price || 2500;
    const serviceName = serviceData?.name || "Salon Service";
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);

    // Fetch Staff Details
    let staffName = "Selected Specialist";
    let staffSnap = await db.doc(`tenants/${tenantId}/staff/${staffId}`).get();
    if (!staffSnap.exists) {
      staffSnap = await db.collection("staff").doc(staffId).get();
    }
    if (staffSnap.exists) {
      staffName = staffSnap.data()?.name || staffName;
    }

    // Determine if an upfront deposit is required and selected
    const shouldChargeDeposit = depositRequired && payDeposit && tenantDepositAmount > 0;
    const depositAmountNum = shouldChargeDeposit ? tenantDepositAmount : 0;
    const remainingBalance = Math.max(0, totalServicePrice - depositAmountNum);

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-minute temporary hold

    // Derive deterministic slot lock document
    const lockDocumentId = getSlotLockKey(staffId, startTimeIso);
    const lockRef = db.doc(`tenants/${tenantId}/slot_locks/${lockDocumentId}`);
    const appointmentRef = db.collection(`tenants/${tenantId}/appointments`).doc();
    const orderId = `BOOKING_${appointmentRef.id}`;

    // Execute atomic transaction
    await db.runTransaction(async (transaction) => {
      const lockDoc = await transaction.get(lockRef);

      if (lockDoc.exists) {
        const lockData = lockDoc.data();
        const lockExpiresAt = lockData?.expiresAt?.toDate ? lockData.expiresAt.toDate() : (lockData?.expiresAt ? new Date(lockData.expiresAt) : null);
        
        // If an active lock exists and has not expired, abort
        if (!lockExpiresAt || lockExpiresAt > new Date()) {
          throw new HttpsError("already-exists", "This time slot is currently held or already reserved.");
        }
      }

      // Reserve Slot Lock (temporary for 15 mins if pending payment, permanent if confirmed)
      transaction.set(lockRef, {
        appointmentId: appointmentRef.id,
        staffId,
        slotTimestamp: admin.firestore.Timestamp.fromDate(startTime),
        expiresAt: shouldChargeDeposit ? admin.firestore.Timestamp.fromDate(expiresAt) : null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Write Appointment Document
      transaction.set(appointmentRef, {
        tenantId,
        customerName,
        customerPhone,
        customerEmail,
        serviceId,
        serviceName,
        servicePrice: totalServicePrice,
        totalServicePrice,
        durationMinutes,
        staffId,
        staffName,
        startTime: admin.firestore.Timestamp.fromDate(startTime),
        endTime: admin.firestore.Timestamp.fromDate(endTime),
        depositAmount: depositAmountNum,
        depositRequired: shouldChargeDeposit,
        paymentStatus: shouldChargeDeposit ? "pending" : "paid",
        bookingStatus: shouldChargeDeposit ? "pending_payment" : "confirmed",
        status: shouldChargeDeposit ? "pending_payment" : "confirmed",
        bookingChannel: channel,
        payhereOrderId: shouldChargeDeposit ? orderId : null,
        remainingBalance,
        expiresAt: shouldChargeDeposit ? admin.firestore.Timestamp.fromDate(expiresAt) : null,
        lockDocumentId,
        notes: notes || "",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    // If no deposit is charged, return confirmed booking result directly
    if (!shouldChargeDeposit) {
      return {
        success: true,
        requiresPayment: false,
        confirmationId: appointmentRef.id,
        appointmentId: appointmentRef.id,
        scheduledStart: startTime.toISOString(),
        scheduledEnd: endTime.toISOString(),
        status: "confirmed",
        bookingStatus: "confirmed",
        serviceName,
        staffName,
        depositAmount: 0,
        remainingBalance: totalServicePrice,
      };
    }

    // 3. Generate PayHere MD5 Signature Hash
    const merchantId = process.env.PAYHERE_MERCHANT_ID || "1211140"; // Sandbox default fallback
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET || "4Nx8L5K9M2P7Q1R3T6V0W8Z4X2";
    const depositAmountFormatted = depositAmountNum.toFixed(2);
    const currency = "LKR";

    const hashedSecret = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const hashString = `${merchantId}${orderId}${depositAmountFormatted}${currency}${hashedSecret}`;
    const generatedHash = crypto.createHash("md5").update(hashString).digest("hex").toUpperCase();

    return {
      success: true,
      requiresPayment: true,
      orderId,
      amount: depositAmountFormatted,
      currency,
      hash: generatedHash,
      merchantId,
      tenantName,
      appointmentId: appointmentRef.id,
      confirmationId: appointmentRef.id,
      scheduledStart: startTime.toISOString(),
      scheduledEnd: endTime.toISOString(),
      serviceName,
      staffName,
      depositAmount: depositAmountNum,
      remainingBalance,
    };
  }
);

/**
 * HTTPS Webhook: PayHere IPN Notification Endpoint (`notify_url`)
 * Verifies PayHere cryptographic signature, commits booking confirmation, and credits tenant ledger.
 */
export const payhereNotifyWebhook = onRequest(
  { secrets: ["PAYHERE_MERCHANT_ID", "PAYHERE_MERCHANT_SECRET"], cors: true },
  async (req, res) => {
    try {
      const data = req.body;
      const {
        merchant_id,
        order_id,
        payhere_amount,
        payhere_currency,
        status_code,
        md5sig,
        custom_1: tenantId = "royal-salon",
        custom_2: appointmentId,
        payment_id,
      } = data;

      if (!appointmentId || !md5sig) {
        res.status(400).send("Missing required PayHere notification parameters.");
        return;
      }

      const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET || "4Nx8L5K9M2P7Q1R3T6V0W8Z4X2";
      const hashedSecret = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
      const verificationString = `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hashedSecret}`;
      const verificationHash = crypto.createHash("md5").update(verificationString).digest("hex").toUpperCase();

      // Verify MD5 signature against tampering
      if (verificationHash !== md5sig && process.env.NODE_ENV === "production") {
        console.error("PayHere signature mismatch:", { verificationHash, md5sig });
        res.status(400).send("Tampered signature verification.");
        return;
      }

      const appointmentRef = db.doc(`tenants/${tenantId}/appointments/${appointmentId}`);
      const tenantRef = db.doc(`tenants/${tenantId}`);
      const paidAmount = parseFloat(payhere_amount) || 500;

      if (status_code === "2") {
        // Status 2: Payment Successful
        await db.runTransaction(async (transaction) => {
          const apptDoc = await transaction.get(appointmentRef);
          if (!apptDoc.exists) return;

          const apptData = apptDoc.data();

          // If lock exists, remove expiresAt to make slot permanently booked
          if (apptData?.lockDocumentId) {
            const lockRef = db.doc(`tenants/${tenantId}/slot_locks/${apptData.lockDocumentId}`);
            transaction.update(lockRef, {
              expiresAt: null,
            });
          }

          transaction.update(appointmentRef, {
            paymentStatus: "paid",
            bookingStatus: "confirmed",
            status: "confirmed",
            payherePaymentId: payment_id || `PH-${Date.now()}`,
            paidAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });

          // Credit deposit amount to the salon tenant's balance ledger
          transaction.set(
            tenantRef,
            {
              balanceOwed: admin.firestore.FieldValue.increment(paidAmount),
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        });

        console.log(`Successfully confirmed PayHere deposit booking: ${appointmentId} for tenant: ${tenantId}`);
      } else {
        // Payment failed or dismissed (status -1, -2, -3)
        const apptDoc = await appointmentRef.get();
        if (apptDoc.exists) {
          const apptData = apptDoc.data();
          if (apptData?.lockDocumentId) {
            await db.doc(`tenants/${tenantId}/slot_locks/${apptData.lockDocumentId}`).delete();
          }
          await appointmentRef.update({
            paymentStatus: "failed",
            bookingStatus: "cancelled",
            status: "cancelled",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      res.status(200).send("Webhook processed successfully.");
    } catch (err) {
      console.error("PayHere webhook processing error:", err);
      res.status(500).send("Internal Server Error.");
    }
  }
);

/**
 * Callable / Worker: Cleans up expired 15-minute temporary reservation holds
 */
export const cleanExpiredHolds = onCall(async () => {
  try {
    const now = admin.firestore.Timestamp.now();
    const tenantsSnap = await db.collection("tenants").get();
    let cleanedCount = 0;

    for (const tenantDoc of tenantsSnap.docs) {
      const expiredLocks = await tenantDoc.ref
        .collection("slot_locks")
        .where("expiresAt", "<=", now)
        .get();

      if (!expiredLocks.empty) {
        const batch = db.batch();
        expiredLocks.forEach((lockDoc) => {
          batch.delete(lockDoc.ref);
          cleanedCount++;
        });
        await batch.commit();
      }
    }

    return { success: true, cleanedCount };
  } catch (error: any) {
    console.error("Clean holds error:", error);
    throw new HttpsError("internal", error.message);
  }
});

/**
 * Callable Cloud Function: Cancels an appointment and releases its slot lock.
 */
export const cancelAppointment = onCall(async (request) => {
  const { tenantId = "royal-salon", appointmentId, reason = "" } = request.data;
  if (!appointmentId) {
    throw new HttpsError("invalid-argument", "Appointment ID is required.");
  }

  const appointmentRef = db.doc(`tenants/${tenantId}/appointments/${appointmentId}`);

  return await db.runTransaction(async (transaction) => {
    let doc = await transaction.get(appointmentRef);
    if (!doc.exists) {
      // Fallback for root collection
      const rootApptRef = db.collection("appointments").doc(appointmentId);
      doc = await transaction.get(rootApptRef);
      if (!doc.exists) {
        throw new HttpsError("not-found", "Appointment record not found.");
      }
    }

    const apptData = doc.data();
    if (apptData?.status === "cancelled") {
      return { success: true, message: "Appointment is already cancelled." };
    }

    // Release lock document if recorded
    if (apptData?.lockDocumentId) {
      const lockRef = db.doc(`tenants/${tenantId}/slot_locks/${apptData.lockDocumentId}`);
      transaction.delete(lockRef);
    }

    transaction.update(appointmentRef, {
      status: "cancelled",
      bookingStatus: "cancelled",
      cancellationReason: reason,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, appointmentId, status: "cancelled" };
  });
});

/**
 * Eventarc Trigger: Dispatches Push Notifications & WhatsApp Confirmations
 */
export const onAppointmentCreated = onDocumentCreated(
  "tenants/{tenantId}/appointments/{appointmentId}",
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const bookingData = snapshot.data();
    const { tenantId, appointmentId } = event.params;

    // 1. Deliver Native Push Notification to Salon Owner via FCM
    try {
      const tenantSnap = await db.doc(`tenants/${tenantId}`).get();
      const ownerUid = tenantSnap.data()?.ownerUid;

      if (ownerUid) {
        const adminSnapshot = await db.collection("admins").doc(ownerUid).get();
        const fcmToken = adminSnapshot.data()?.fcmToken;

        if (fcmToken) {
          const timeFormatted = bookingData.startTime?.toDate
            ? bookingData.startTime.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : new Date(bookingData.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

          await admin.messaging().send({
            token: fcmToken,
            notification: {
              title: "✦ New Salon Booking",
              body: `${bookingData.customerName} - ${bookingData.serviceName} at ${timeFormatted}`,
            },
            data: {
              appointmentId: appointmentId,
              tenantId: tenantId,
              route: "/admin",
            },
          });
        }
      }
    } catch (fcmError) {
      console.warn("FCM dispatch notice:", fcmError);
    }

    // 2. Deliver Outbound WhatsApp Confirmation via Meta Cloud API
    const recipientPhone = (bookingData.customerPhone || "").replace(/[^0-9]/g, "");
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

    if (recipientPhone && phoneNumberId && accessToken) {
      const graphApiUrl = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;
      try {
        const startFormatted = bookingData.startTime?.toDate
          ? bookingData.startTime.toDate().toLocaleString()
          : new Date(bookingData.startTime).toLocaleString();

        await axios.post(
          graphApiUrl,
          {
            messaging_product: "whatsapp",
            to: recipientPhone,
            type: "template",
            template: {
              name: "appointment_confirmation_utility",
              language: { code: "en_US" },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: bookingData.customerName },
                    { type: "text", text: bookingData.serviceName },
                    { type: "text", text: startFormatted },
                  ],
                },
              ],
            },
          },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          }
        );
      } catch (whatsappError: any) {
        console.warn("WhatsApp delivery notice:", whatsappError?.response?.data || whatsappError.message);
      }
    }
  }
);
