"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCheckoutSession = void 0;
const https_1 = require("firebase-functions/v2/https");
const stripe_1 = __importDefault(require("stripe"));
const stripe = new stripe_1.default(process.env.STRIPE_SECRET_KEY || "", {
    apiVersion: "2026-10-28",
});
exports.createCheckoutSession = (0, https_1.onRequest)({
    cors: true,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
}, async (req, res) => {
    try {
        const { priceId, tenantId, successUrl, cancelUrl } = req.body || {};
        if (!priceId) {
            res.status(400).json({ error: "priceId is required" });
            return;
        }
        const session = await stripe.checkout.sessions.create({
            // @ts-ignore
            payment_method_types: ["card"],
            line_items: [{ price: priceId, quantity: 1 }],
            mode: "subscription",
            success_url: successUrl || "",
            cancel_url: cancelUrl || "",
            metadata: {
                tenantId: tenantId || "",
            },
            subscription_data: {
                metadata: {
                    tenantId: tenantId || "",
                },
            },
        });
        res.json({ url: session.url });
    }
    catch (error) {
        console.error("Stripe checkout error:", error);
        res.status(500).json({ error: error.message });
    }
});
//# sourceMappingURL=stripe.js.map