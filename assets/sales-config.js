/* Public settings only. Never put secret Stripe keys or customer data here.
   This pilot is deliberately CLOSED until the owner approves readiness, verifies
   the actual Stripe link and configures the final all-inclusive price/fees. */
window.TRAPFAN_SALES = Object.freeze({
  enabled: false,
  currency: "EUR",
  unitPrice: 99,
  shippingCountry: "LT",
  shippingPrice: null,
  shippingMethod: {en:"",lt:""},
  deliveryEstimate: {en:"",lt:""},
  sdCapacityGb: null, // Planned microSD in pilot bundle; verify chosen capacity with firmware.
  readyStock: 0,
  stripeLimitVerified: false,
  productReady: false,
  sellerReady: false,
  sellerInfoUrl: "",
  purchaseTermsUrl: "",
  privacyUrl: "",
  shipToMeStripeUrl: "",
  // First pilot is one device per purchase, self-shipping only.
  // Gift purchase remains a future separate workflow.
  giftStripeUrl: ""
});
