"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setUserCustomRole = exports.assignSalonOwnerRole = exports.syncUserProfile = exports.onAppointmentCreated = exports.cancelAppointment = exports.cleanExpiredHolds = exports.payhereNotifyWebhook = exports.initiateDepositBooking = void 0;
exports.getSlotLockKey = getSlotLockKey;
exports.generateReferenceNumber = generateReferenceNumber;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = __importStar(require("firebase-admin"));
const crypto = __importStar(require("crypto"));
const axios_1 = __importDefault(require("axios"));
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
/**
 * Derives a deterministic document key for slot isolation.
 * Format: lock_{staffId}_{normalizedIsoTime}
 */
function getSlotLockKey(staffId, startTimeIso) {
    const startTime = new Date(startTimeIso);
    const normalizedTimeKey = startTime.toISOString().replace(/[:.]/g, "-");
    return `lock_${staffId}_${normalizedTimeKey}`;
}
/**
 * Generates a human-friendly booking reference number.
 * Format: {PREFIX}-{YY}{MM}-{RANDOM4}
 * PREFIX derived from tenant slug (e.g., "salon-tharunya" -> "ST")
 */
function generateReferenceNumber(tenantSlug) {
    let prefix = 'ST';
    if (tenantSlug) {
        const parts = tenantSlug.split('-').filter(Boolean);
        if (parts.length >= 2) {
            prefix = (parts[0][0] + parts[1][0]).toUpperCase();
        }
        else if (parts[0]) {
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
exports.initiateDepositBooking = (0, https_1.onCall)(async (request) => {
    const data = request.data;
    const { tenantId = "royal-salon", serviceId, staffId, startTimeIso, customerName, customerPhone, customerEmail = "customer@gmail.com", payDeposit = true, notes = "", channel = "web", } = data;
    if (!serviceId || !staffId || !startTimeIso || !customerName || !customerPhone) {
        throw new https_1.HttpsError("invalid-argument", "Required reservation attributes missing.");
    }
    const startTime = new Date(startTimeIso);
    if (isNaN(startTime.getTime())) {
        throw new https_1.HttpsError("invalid-argument", "Malformed start time timestamp.");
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
                throw new https_1.HttpsError("already-exists", "This time slot is currently held or already reserved.");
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
});
/**
 * HTTPS Webhook: PayHere IPN Notification Endpoint (`notify_url`)
 * Verifies PayHere cryptographic signature, commits booking confirmation, and credits tenant ledger.
 */
exports.payhereNotifyWebhook = (0, https_1.onRequest)({ cors: true }, async (req, res) => {
    try {
        const data = req.body;
        const { merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig, custom_1: tenantId = "royal-salon", custom_2: appointmentId, payment_id, } = data;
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
                if (!apptDoc.exists)
                    return;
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
                transaction.set(tenantRef, {
                    balanceOwed: admin.firestore.FieldValue.increment(paidAmount),
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                }, { merge: true });
            });
            console.log(`Successfully confirmed PayHere deposit booking: ${appointmentId} for tenant: ${tenantId}`);
        }
        else {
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
    }
    catch (err) {
        console.error("PayHere webhook processing error:", err);
        res.status(500).send("Internal Server Error.");
    }
});
/**
 * Callable / Worker: Cleans up expired 15-minute temporary reservation holds
 */
exports.cleanExpiredHolds = (0, https_1.onCall)(async () => {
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
    }
    catch (error) {
        console.error("Clean holds error:", error);
        throw new https_1.HttpsError("internal", error.message);
    }
});
/**
 * Callable Cloud Function: Cancels an appointment and releases its slot lock.
 */
exports.cancelAppointment = (0, https_1.onCall)(async (request) => {
    const { tenantId = "royal-salon", appointmentId, reason = "" } = request.data;
    if (!appointmentId) {
        throw new https_1.HttpsError("invalid-argument", "Appointment ID is required.");
    }
    const appointmentRef = db.doc(`tenants/${tenantId}/appointments/${appointmentId}`);
    return await db.runTransaction(async (transaction) => {
        let doc = await transaction.get(appointmentRef);
        if (!doc.exists) {
            // Fallback for root collection
            const rootApptRef = db.collection("appointments").doc(appointmentId);
            doc = await transaction.get(rootApptRef);
            if (!doc.exists) {
                throw new https_1.HttpsError("not-found", "Appointment record not found.");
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
exports.onAppointmentCreated = (0, firestore_1.onDocumentCreated)("tenants/{tenantId}/appointments/{appointmentId}", async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const bookingData = snapshot.data();
    const { tenantId, appointmentId } = event.params;
    // 1. Deliver Native Push Notification to Salon Owner via FCM
    try {
        const tenantSnap = await db.doc(`tenants/${tenantId}`).get();
        const ownerUid = tenantSnap.data()?.ownerUid;
        // Find FCM tokens: either for the specific ownerUid or any admin assigned to this tenant
        const tokensToSend = new Set();
        if (ownerUid) {
            const adminSnapshot = await db.collection("admins").doc(ownerUid).get();
            const fcmToken = adminSnapshot.data()?.fcmToken;
            if (fcmToken)
                tokensToSend.add(fcmToken);
        }
        // Also check admins collection for any admin with matching tenantId or all admins
        const matchingAdmins = await db.collection("admins").where("tenantId", "in", [tenantId, "all"]).get();
        matchingAdmins.forEach((doc) => {
            const token = doc.data()?.fcmToken;
            if (token)
                tokensToSend.add(token);
        });
        // Also get any general admin tokens
        const allAdmins = await db.collection("admins").limit(10).get();
        allAdmins.forEach((doc) => {
            const d = doc.data();
            if (d?.fcmToken && (!d.tenantId || d.tenantId === tenantId)) {
                tokensToSend.add(d.fcmToken);
            }
        });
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
            await Promise.allSettled(messages.map((m) => admin.messaging().send(m)));
            console.log(`Dispatched push notifications to ${tokensToSend.size} admin device(s).`);
        }
    }
    catch (fcmError) {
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
            await axios_1.default.post(graphApiUrl, {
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
            }, {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
            });
        }
        catch (whatsappError) {
            console.warn("WhatsApp delivery notice:", whatsappError?.response?.data || whatsappError.message);
        }
    }
});
// ==========================================
// --- ROLE MANAGEMENT & CUSTOM CLAIMS ---
// ==========================================
/**
 * Callable Function to ensure initial customer claims & sync profile on user login
 */
exports.syncUserProfile = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be authenticated.");
    }
    const uid = request.auth.uid;
    const token = request.auth.token;
    const user = await admin.auth().getUser(uid);
    const userDocRef = db.collection("users").doc(uid);
    const userDoc = await userDocRef.get();
    let role = token.role || "customer";
    let tenantId = token.tenantId || null;
    if (userDoc.exists) {
        const data = userDoc.data();
        if (data?.role)
            role = data.role;
        if (data?.tenantId)
            tenantId = data.tenantId;
    }
    else {
        // If first user on the platform and email contains super admin keyword, seed super_admin
        const email = (user.email || "").toLowerCase();
        if (email.includes("admin") ||
            email === "admin@aurasalon.com" ||
            email === "pasinduuthpal@gmail.com") {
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
exports.assignSalonOwnerRole = (0, https_1.onCall)(async (request) => {
    // 1. Verify that caller is a super_admin
    if (request.auth?.token.role !== "super_admin") {
        throw new https_1.HttpsError("permission-denied", "Only platform administrators can assign roles.");
    }
    const { targetEmail, tenantId } = request.data;
    if (!targetEmail || !tenantId) {
        throw new https_1.HttpsError("invalid-argument", "Target email and tenantId are required.");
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
        await userDocRef.set({
            email: user.email,
            displayName: user.displayName || "",
            role: "salon_owner",
            tenantId: tenantId,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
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
    }
    catch (error) {
        throw new https_1.HttpsError("internal", error.message || "Failed to assign salon owner role.");
    }
});
/**
 * Super Admin Function to seed or assign any custom role
 */
exports.setUserCustomRole = (0, https_1.onCall)(async (request) => {
    if (request.auth?.token.role !== "super_admin") {
        throw new https_1.HttpsError("permission-denied", "Only super administrators can set custom roles.");
    }
    const { targetUid, role, tenantId = null } = request.data;
    if (!targetUid || !role) {
        throw new https_1.HttpsError("invalid-argument", "Target UID and role are required.");
    }
    await admin.auth().setCustomUserClaims(targetUid, {
        role,
        tenantId,
    });
    await db.collection("users").doc(targetUid).set({
        role,
        tenantId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    return { success: true, targetUid, role, tenantId };
});
//# sourceMappingURL=index.js.map