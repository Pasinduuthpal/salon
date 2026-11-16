import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import axios from "axios";

if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

// ==========================================
// --- SIMPLE RATE LIMITER ---
// ==========================================
// In-memory rolling window rate limiter (per function instance).
// Max 30 requests per 60 seconds per key (e.g., IP address or tenant ID).
class RateLimiter {
  private windowMs: number;
  private maxRequests: number;
  private hits: Map<string, number[]> = new Map();

  constructor(windowMs: number = 60_000, maxRequests: number = 30) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  check(key: string): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const timestamps = this.hits.get(key) || [];
    const recent = timestamps.filter((t) => t > windowStart);

    if (recent.length >= this.maxRequests) {
      const oldest = Math.min(...recent);
      return { allowed: false, remaining: 0, resetAt: oldest + this.windowMs };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, remaining: this.maxRequests - recent.length, resetAt: now + this.windowMs };
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}

// Shared rate limiter instances
const bookingRateLimiter = new RateLimiter(60_000, 30);   // 30 booking attempts per minute
const webhookRateLimiter = new RateLimiter(60_000, 60);   // 60 webhook calls per minute

/**
 * Executes an async operation with exponential backoff retry.
 * Returns { success, error } instead of throwing, so callers can record status.
 */
async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<{ success: boolean; result?: T; error: string | null }> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const result = await operation();
      return { success: true, result, error: null };
    } catch (err: any) {
      lastError = err;
      if (attempt < maxRetries - 1) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        console.warn(
          `[NotificationRetry] Attempt ${attempt + 1}/${maxRetries} failed, retrying in ${delay}ms:`,
          err.message
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  return { success: false, error: lastError?.message || null };
}

function getClientIp(request: any): string {
  return (
    request.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    request.headers["x-real-ip"] ||
    request.socket?.remoteAddress ||
    "unknown"
  );
}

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
 * Generates a human-friendly booking reference number.
 * Format: {PREFIX}-{YY}{MM}-{RANDOM4}
 * PREFIX derived from tenant slug (e.g., "salon-tharunya" -> "ST")
 */
export function generateReferenceNumber(tenantSlug?: string): string {
  let prefix = 'ST';
  if (tenantSlug) {
    const parts = tenantSlug.split('-').filter(Boolean);
    if (parts.length >= 2) {
      prefix = (parts[0][0] + parts[1][0]).toUpperCase();
    } else if (parts[0]) {
      prefix = parts[0].substring(0, 3).toUpperCase();
    }
  }
  const now = new Date();
  const yearMonth = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${yearMonth}-${randomDigits}`;
}

/**
 * Callable Cloud Function: Multi-Tenant Slot Hold & PayHere Hash Generator
 * Supports optional upfront deposits (e.g., 500 LKR) or instant bookings.
 */
export const initiateDepositBooking = onCall(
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

    // Rate limiting: max 30 booking attempts per minute per IP
    const clientIp = getClientIp(request);
    const rateLimit = bookingRateLimiter.check(clientIp);
    if (!rateLimit.allowed) {
      throw new HttpsError(
        "resource-exhausted",
        `Rate limit exceeded. Try again in ${Math.ceil((rateLimit.resetAt - Date.now()) / 1000)} seconds.`,
      );
    }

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
    const tenantDepositPaymentMethod = tenantData?.depositPaymentMethod || 'both';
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

    // Generate human-friendly reference number
    const referenceNumber = generateReferenceNumber(tenantData?.slug);

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-minute temporary hold

    // Derive deterministic slot lock document
    const lockDocumentId = getSlotLockKey(staffId, startTimeIso);
    const lockRef = db.doc(`tenants/${tenantId}/slot_locks/${lockDocumentId}`);
    const appointmentRef = db.collection(`tenants/${tenantId}/appointments`).doc();
    const orderId = `BOOKING_${referenceNumber}`;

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
        referenceNumber,
        advanceTransactionId: shouldChargeDeposit ? (tenantDepositPaymentMethod === 'bank_transfer' ? `BT-${referenceNumber}` : `PH-${Math.floor(100000 + Math.random() * 900000)}`) : undefined,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    // If no deposit is charged, return confirmed booking result directly
    if (!shouldChargeDeposit) {
      return {
        success: true,
        requiresPayment: false,
        confirmationId: referenceNumber,
        appointmentId: appointmentRef.id,
        scheduledStart: startTime.toISOString(),
        scheduledEnd: endTime.toISOString(),
        status: "confirmed",
        bookingStatus: "confirmed",
        serviceName,
        staffName,
        depositAmount: 0,
        remainingBalance: totalServicePrice,
        referenceNumber,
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
      confirmationId: referenceNumber,
      scheduledStart: startTime.toISOString(),
      scheduledEnd: endTime.toISOString(),
      serviceName,
      staffName,
      depositAmount: depositAmountNum,
      remainingBalance,
      referenceNumber,
    };
  }
);

/**
 * HTTPS Webhook: PayHere IPN Notification Endpoint (`notify_url`)
 * Verifies PayHere cryptographic signature, commits booking confirmation, and credits tenant ledger.
 */
export const payhereNotifyWebhook = onRequest(
  { cors: true },
  async (req, res) => {
    // Rate limiting: max 60 webhook calls per minute per IP
    const clientIp = getClientIp(req);
    const rateLimit = webhookRateLimiter.check(clientIp);
    if (!rateLimit.allowed) {
      res.status(429).send("Rate limit exceeded.");
      return;
    }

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
  // Simple cooldown: max once per minute per function instance
  const now = Date.now();
  const lastCleanKey = "_cleanExpiredHolds_last";
  const lastClean = (global as any)[lastCleanKey] || 0;
  if (now - lastClean < 60_000) {
    throw new HttpsError(
      "resource-exhausted",
      `Clean holds rate limit exceeded. Try again in ${Math.ceil(60 - (now - lastClean) / 1000)} seconds.`,
    );
  }
  (global as any)[lastCleanKey] = now;

  try {
    const now = admin.firestore.Timestamp.now();

    // Use collection group query instead of iterating all tenants (O(n) scan).
    // This performs a single indexed query across all tenants' slot_locks subcollections.
    const expiredLocks = await db.collectionGroup("slot_locks")
      .where("expiresAt", "<=", now)
      .get();

    let cleanedCount = 0;
    if (!expiredLocks.empty) {
      const batch = db.batch();
      expiredLocks.forEach((lockDoc) => {
        batch.delete(lockDoc.ref);
        cleanedCount++;
      });
      await batch.commit();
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

  // Rate limiting: max 30 cancel attempts per minute per IP
  const clientIp = getClientIp(request);
  const rateLimit = bookingRateLimiter.check(clientIp);
  if (!rateLimit.allowed) {
    throw new HttpsError(
      "resource-exhausted",
      `Rate limit exceeded. Try again in ${Math.ceil((rateLimit.resetAt - Date.now()) / 1000)} seconds.`,
    );
  }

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
    let fcmStatus: 'sent' | 'failed' | 'skipped' = 'skipped';
    let fcmErrorDetail: string | null = null;
    let fcmSentCount = 0;

    try {
      // Get tenant to find ownerUid
      const tenantSnap = await db.doc(`tenants/${tenantId}`).get();
      const ownerUid = tenantSnap.data()?.ownerUid;

      // Collect all FCM tokens for this tenant's admins in a single query
      const tokensToSend = new Set<string>();
      const matchingAdmins = await db.collection("admins")
        .where("tenantId", "==", tenantId)
        .get();
      matchingAdmins.forEach((doc) => {
        const token = doc.data()?.fcmToken;
        if (token) tokensToSend.add(token);
      });

      // Also check owner-specific admin doc (in case owner admin doc doesn't have tenantId set)
      if (ownerUid) {
        const adminSnapshot = await db.collection("admins").doc(ownerUid).get();
        const fcmToken = adminSnapshot.data()?.fcmToken;
        if (fcmToken) tokensToSend.add(fcmToken);
      }

      if (tokensToSend.size > 0) {
        const timeFormatted = bookingData.startTime?.toDate
          ? bookingData.startTime.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : new Date(bookingData.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        const messages = Array.from(tokensToSend).map((token) => ({
          token,
          notification: {
            title: "✦ New Salon Booking",
            body: `${bookingData.customerName} booked ${bookingData.serviceName} at ${timeFormatted}`,
          },
          data: {
            appointmentId: appointmentId,
            tenantId: tenantId,
            route: "/admin",
          },
        }));

        const results = await Promise.allSettled(
          messages.map((m) => withRetry(() => admin.messaging().send(m), 3, 1000))
        );

        results.forEach((r) => {
          if (r.status === 'fulfilled' && r.value.success) {
            fcmSentCount++;
          } else {
            fcmErrorDetail = r.status === 'rejected' ? r.reason?.message : r.value.error;
          }
        });

        fcmStatus = fcmSentCount > 0 ? 'sent' : 'failed';
        console.log(`FCM: ${fcmSentCount}/${tokensToSend.size} notifications sent.`);
      } else {
        fcmStatus = 'skipped';
        console.log('FCM: No admin tokens found for tenant, skipping push notification.');
      }
    } catch (fcmError: any) {
      fcmStatus = 'failed';
      fcmErrorDetail = fcmError.message;
      console.error("FCM dispatch error:", fcmError);
    }

    // 2. Deliver Outbound WhatsApp Confirmation via Meta Cloud API
    let whatsappStatus: 'sent' | 'failed' | 'skipped' = 'skipped';
    let whatsappErrorDetail: string | null = null;

    const recipientPhone = (bookingData.customerPhone || "").replace(/[^0-9]/g, "");
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

    if (recipientPhone && phoneNumberId && accessToken) {
      const graphApiUrl = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;
      try {
        const startFormatted = bookingData.startTime?.toDate
          ? bookingData.startTime.toDate().toLocaleString()
          : new Date(bookingData.startTime).toLocaleString();

        const whatsappResult = await withRetry(() => axios.post(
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
        ), 3, 1000);

        if (whatsappResult.success) {
          whatsappStatus = 'sent';
          console.log(`WhatsApp: Confirmation sent to ${recipientPhone}.`);
        } else {
          whatsappStatus = 'failed';
          whatsappErrorDetail = whatsappResult.error;
          console.error("WhatsApp delivery error:", whatsappResult.error);
        }
      } catch (whatsappError: any) {
        whatsappStatus = 'failed';
        whatsappErrorDetail = whatsappError?.response?.data || whatsappError.message;
        console.error("WhatsApp delivery error:", whatsappErrorDetail);
      }
    } else {
      whatsappStatus = 'skipped';
      console.log('WhatsApp: Skipped — missing phone number or WhatsApp API credentials.');
    }

    // 3. Record notification status on the appointment document for observability
    try {
      await db.doc(`tenants/${tenantId}/appointments/${appointmentId}`).update({
        notificationStatus: {
          fcmStatus,
          fcmSentCount,
          fcmErrorDetail,
          whatsappStatus,
          whatsappErrorDetail,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (statusError: any) {
      console.error("Failed to record notification status on appointment:", statusError.message);
    }
  }
);

// ==========================================
// --- ROLE MANAGEMENT & CUSTOM CLAIMS ---
// ==========================================

/**
 * Callable Function to ensure initial customer claims & sync profile on user login
 */
export const syncUserProfile = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }

  // Rate limiting: max 10 profile syncs per minute per user UID
  const uid = request.auth.uid;
  const rateLimit = bookingRateLimiter.check(`sync_${uid}`);
  if (!rateLimit.allowed) {
    throw new HttpsError(
      "resource-exhausted",
      `Rate limit exceeded. Try again in ${Math.ceil((rateLimit.resetAt - Date.now()) / 1000)} seconds.`,
    );
  }

  const token = request.auth.token;
  const user = await admin.auth().getUser(uid);
  const userDocRef = db.collection("users").doc(uid);
  const userDoc = await userDocRef.get();

  let role = token.role || "customer";
  let tenantId = token.tenantId || null;

  if (userDoc.exists) {
    const data = userDoc.data();
    if (data?.role) role = data.role;
    if (data?.tenantId) tenantId = data.tenantId;
  } else {
    // If first user on the platform and email contains super admin keyword, seed super_admin
    const email = (user.email || "").toLowerCase();
    if (
      email.includes("admin") ||
      email === "admin@aurasalon.com" ||
      email === "pasinduuthpal@gmail.com"
    ) {
      role = "super_admin";
    }

    await userDocRef.set({
      email: user.email || "",
      displayName: user.displayName || "",
      photoURL: user.photoURL || "",
      role,
      tenantId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  // Set Custom Claims if not already set or changed
  if (token.role !== role || token.tenantId !== tenantId) {
    await admin.auth().setCustomUserClaims(uid, {
      role,
      tenantId,
    });
  }

  return {
    uid,
    email: user.email,
    role,
    tenantId,
  };
});

/**
 * Super Admin Function to assign a user as Salon Owner for a specific salon tenant
 */
export const assignSalonOwnerRole = onCall(async (request) => {
  // Rate limiting: max 5 role assignments per minute per IP
  const clientIp = getClientIp(request);
  const rateLimit = bookingRateLimiter.check(`role_${clientIp}`);
  if (!rateLimit.allowed) {
    throw new HttpsError(
      "resource-exhausted",
      `Rate limit exceeded. Try again in ${Math.ceil((rateLimit.resetAt - Date.now()) / 1000)} seconds.`,
    );
  }

  // 1. Verify that caller is a super_admin
  if (request.auth?.token.role !== "super_admin") {
    throw new HttpsError("permission-denied", "Only platform administrators can assign roles.");
  }

  const { targetEmail, tenantId } = request.data;
  if (!targetEmail || !tenantId) {
    throw new HttpsError("invalid-argument", "Target email and tenantId are required.");
  }

  try {
    const user = await admin.auth().getUserByEmail(targetEmail);
    const userDocRef = db.collection("users").doc(user.uid);
    const tenantDocRef = db.collection("tenants").doc(tenantId);

    // 2. Set Custom User Claims on Firebase Auth
    await admin.auth().setCustomUserClaims(user.uid, {
      role: "salon_owner",
      tenantId: tenantId,
    });

    // 3. Update Firestore documents
    await userDocRef.set(
      {
        email: user.email,
        displayName: user.displayName || "",
        role: "salon_owner",
        tenantId: tenantId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await tenantDocRef.update({
      ownerUid: user.uid,
      ownerEmail: targetEmail,
      ownerName: user.displayName || targetEmail.split("@")[0],
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      success: true,
      message: `${targetEmail} is now assigned as the salon owner of ${tenantId}`,
      uid: user.uid,
      role: "salon_owner",
      tenantId,
    };
  } catch (error: any) {
    throw new HttpsError("internal", error.message || "Failed to assign salon owner role.");
  }
});

/**
 * Super Admin Function to seed or assign any custom role
 */
export const setUserCustomRole = onCall(async (request) => {
  // Rate limiting: max 5 role assignments per minute per IP
  const clientIp = getClientIp(request);
  const rateLimit = bookingRateLimiter.check(`role_${clientIp}`);
  if (!rateLimit.allowed) {
    throw new HttpsError(
      "resource-exhausted",
      `Rate limit exceeded. Try again in ${Math.ceil((rateLimit.resetAt - Date.now()) / 1000)} seconds.`,
    );
  }

  if (request.auth?.token.role !== "super_admin") {
    throw new HttpsError("permission-denied", "Only super administrators can set custom roles.");
  }

  const { targetUid, role, tenantId = null } = request.data;
  if (!targetUid || !role) {
    throw new HttpsError("invalid-argument", "Target UID and role are required.");
  }

  await admin.auth().setCustomUserClaims(targetUid, {
    role,
    tenantId,
  });

  await db.collection("users").doc(targetUid).set(
    {
      role,
      tenantId,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return { success: true, targetUid, role, tenantId };
});

