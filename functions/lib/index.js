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
exports.whatsappWebhook = exports.onAppointmentCreated = exports.rescheduleAppointment = exports.cancelAppointment = exports.bookAppointment = void 0;
exports.getSlotLockKey = getSlotLockKey;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = __importStar(require("firebase-admin"));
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
 * Callable Cloud Function: Atomically reserves a salon appointment.
 */
exports.bookAppointment = (0, https_1.onCall)(async (request) => {
    const data = request.data;
    const { serviceId, staffId, startTimeIso, customerName, customerPhone, channel = "web", advanceAmount = 500, advancePaymentStatus = "paid", advancePaymentMethod = "card", advanceTransactionId, notes = "", } = data;
    if (!serviceId || !staffId || !startTimeIso || !customerName || !customerPhone) {
        throw new https_1.HttpsError("invalid-argument", "Required reservation attributes missing.");
    }
    const startTime = new Date(startTimeIso);
    if (isNaN(startTime.getTime())) {
        throw new https_1.HttpsError("invalid-argument", "Malformed start time timestamp.");
    }
    const serviceSnapshot = await db.collection("services").doc(serviceId).get();
    if (!serviceSnapshot.exists) {
        throw new https_1.HttpsError("not-found", "Target service offering does not exist.");
    }
    const serviceData = serviceSnapshot.data();
    const durationMinutes = serviceData?.durationMinutes || 30;
    const price = serviceData?.price || 0;
    const serviceName = serviceData?.name || "Salon Service";
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
    const remainingBalance = Math.max(0, price - advanceAmount);
    const txnId = advanceTransactionId || `TXN-LKR-${Math.floor(100000 + Math.random() * 900000)}`;
    // Fetch staff name
    let staffName = "Selected Specialist";
    const staffSnapshot = await db.collection("staff").doc(staffId).get();
    if (staffSnapshot.exists) {
        staffName = staffSnapshot.data()?.name || staffName;
    }
    // Derive deterministic document key to ensure atomic slot isolation
    const lockDocumentId = getSlotLockKey(staffId, startTimeIso);
    const lockReference = db.collection("slot_locks").doc(lockDocumentId);
    const appointmentReference = db.collection("appointments").doc();
    return await db.runTransaction(async (transaction) => {
        const activeLock = await transaction.get(lockReference);
        if (activeLock.exists) {
            throw new https_1.HttpsError("already-exists", "The requested temporal window is already reserved. Please select another slot.");
        }
        // Set lock
        transaction.set(lockReference, {
            appointmentId: appointmentReference.id,
            staffId: staffId,
            slotTimestamp: admin.firestore.Timestamp.fromDate(startTime),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        // Create appointment
        transaction.set(appointmentReference, {
            customerName,
            customerPhone,
            serviceId,
            serviceName,
            servicePrice: price,
            durationMinutes,
            staffId,
            staffName,
            startTime: admin.firestore.Timestamp.fromDate(startTime),
            endTime: admin.firestore.Timestamp.fromDate(endTime),
            status: "confirmed",
            bookingChannel: channel,
            advanceAmount,
            advancePaymentStatus,
            advancePaymentMethod,
            advanceTransactionId: txnId,
            remainingBalance,
            notes: notes || "",
            lockDocumentId,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return {
            confirmationId: appointmentReference.id,
            scheduledStart: startTime.toISOString(),
            scheduledEnd: endTime.toISOString(),
            status: "confirmed",
            serviceName,
            staffName,
            advanceAmount,
            advancePaymentStatus,
            advanceTransactionId: txnId,
            remainingBalance,
        };
    });
});
/**
 * Callable Cloud Function: Cancels an appointment and releases its deterministic slot lock.
 */
exports.cancelAppointment = (0, https_1.onCall)(async (request) => {
    const { appointmentId, reason = "" } = request.data;
    if (!appointmentId) {
        throw new https_1.HttpsError("invalid-argument", "Appointment ID is required.");
    }
    const appointmentRef = db.collection("appointments").doc(appointmentId);
    return await db.runTransaction(async (transaction) => {
        const doc = await transaction.get(appointmentRef);
        if (!doc.exists) {
            throw new https_1.HttpsError("not-found", "Appointment record not found.");
        }
        const apptData = doc.data();
        if (apptData?.status === "cancelled") {
            return { success: true, message: "Appointment is already cancelled." };
        }
        // Release lock document if key is recorded
        if (apptData?.lockDocumentId) {
            const lockRef = db.collection("slot_locks").doc(apptData.lockDocumentId);
            transaction.delete(lockRef);
        }
        // Update appointment status
        transaction.update(appointmentRef, {
            status: "cancelled",
            cancellationReason: reason,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { success: true, appointmentId, status: "cancelled" };
    });
});
/**
 * Callable Cloud Function: Reschedules an appointment by releasing old lock and acquiring new lock.
 */
exports.rescheduleAppointment = (0, https_1.onCall)(async (request) => {
    const { appointmentId, newStaffId, newStartTimeIso } = request.data;
    if (!appointmentId || !newStaffId || !newStartTimeIso) {
        throw new https_1.HttpsError("invalid-argument", "Missing required rescheduling parameters.");
    }
    const newStartTime = new Date(newStartTimeIso);
    if (isNaN(newStartTime.getTime())) {
        throw new https_1.HttpsError("invalid-argument", "Malformed start time timestamp.");
    }
    const appointmentRef = db.collection("appointments").doc(appointmentId);
    const newLockKey = getSlotLockKey(newStaffId, newStartTimeIso);
    const newLockRef = db.collection("slot_locks").doc(newLockKey);
    return await db.runTransaction(async (transaction) => {
        const apptDoc = await transaction.get(appointmentRef);
        if (!apptDoc.exists) {
            throw new https_1.HttpsError("not-found", "Appointment not found.");
        }
        const apptData = apptDoc.data();
        const durationMinutes = apptData?.durationMinutes || 30;
        const newEndTime = new Date(newStartTime.getTime() + durationMinutes * 60000);
        const newLockDoc = await transaction.get(newLockRef);
        if (newLockDoc.exists) {
            throw new https_1.HttpsError("already-exists", "The newly selected slot is already booked. Please choose a different time.");
        }
        // Delete old lock
        if (apptData?.lockDocumentId) {
            transaction.delete(db.collection("slot_locks").doc(apptData.lockDocumentId));
        }
        // Set new lock
        transaction.set(newLockRef, {
            appointmentId,
            staffId: newStaffId,
            slotTimestamp: admin.firestore.Timestamp.fromDate(newStartTime),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        // Update appointment
        transaction.update(appointmentRef, {
            staffId: newStaffId,
            startTime: admin.firestore.Timestamp.fromDate(newStartTime),
            endTime: admin.firestore.Timestamp.fromDate(newEndTime),
            lockDocumentId: newLockKey,
            status: "rescheduled",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return {
            success: true,
            appointmentId,
            newStartTime: newStartTime.toISOString(),
            newEndTime: newEndTime.toISOString(),
            status: "rescheduled",
        };
    });
});
/**
 * Eventarc Trigger: Fires asynchronously when an appointment is created.
 * Dispatches Push Notification to Owner and WhatsApp Confirmation to Customer.
 */
exports.onAppointmentCreated = (0, firestore_1.onDocumentCreated)("appointments/{appointmentId}", async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const bookingData = snapshot.data();
    const appointmentId = event.params.appointmentId;
    // 1. Deliver Native Push Notification to Salon Owner via FCM
    try {
        const adminSnapshot = await db.collection("admins").doc("owner_profile").get();
        const fcmToken = adminSnapshot.data()?.fcmToken;
        if (fcmToken) {
            const timeFormatted = bookingData.startTime?.toDate
                ? bookingData.startTime.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : new Date(bookingData.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            await admin.messaging().send({
                token: fcmToken,
                notification: {
                    title: "✦ New Salon Appointment",
                    body: `${bookingData.customerName} - ${bookingData.serviceName} at ${timeFormatted}`,
                },
                data: {
                    appointmentId: appointmentId,
                    route: "/admin",
                },
            });
            console.log(`Successfully dispatched FCM alert for appointment: ${appointmentId}`);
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
            console.log(`WhatsApp confirmation delivered to ${recipientPhone}`);
        }
        catch (whatsappError) {
            console.warn("WhatsApp delivery notice:", whatsappError?.response?.data || whatsappError.message);
        }
    }
});
/**
 * HTTPS Webhook: Handles Meta WhatsApp Cloud API Verification (GET) and Incoming messages (POST).
 */
exports.whatsappWebhook = (0, https_1.onRequest)({ cors: true }, async (req, res) => {
    // Verification Challenge from Meta Developer Console
    if (req.method === "GET") {
        const mode = req.query["hub.mode"];
        const token = req.query["hub.verify_token"];
        const challenge = req.query["hub.challenge"];
        const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || "aura_salon_secure_verify_token_2026";
        if (mode === "subscribe" && token === verifyToken) {
            res.status(200).send(challenge);
            return;
        }
        else {
            res.status(403).send("Forbidden verification token.");
            return;
        }
    }
    // Incoming webhook notifications from WhatsApp Cloud API
    if (req.method === "POST") {
        try {
            const body = req.body;
            if (body.object === "whatsapp_business_account") {
                const entry = body.entry?.[0];
                const changes = entry?.changes?.[0];
                const value = changes?.value;
                const message = value?.messages?.[0];
                if (message) {
                    const fromPhone = message.from; // Sender phone number
                    const messageText = message.text?.body || "";
                    console.log(`Received WhatsApp message from ${fromPhone}: ${messageText}`);
                    // Acknowledge receipt immediately to Meta within 200 OK
                    res.status(200).json({ status: "received", from: fromPhone });
                    return;
                }
            }
            res.status(200).send("EVENT_RECEIVED");
        }
        catch (err) {
            console.error("Webhook processing error:", err);
            res.status(500).send("Internal Error");
        }
    }
});
//# sourceMappingURL=index.js.map