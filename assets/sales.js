"use strict";
(() => {
  const config = window.TRAPFAN_SALES || {};
  const el = id => document.getElementById(id);
  const lt = window.tfLang === "lt";
  const text = (en, lithuanian) => lt ? lithuanian : en;
  // Integer cents make the total exact. Stripe is authoritative for payment.
  const cents = (v,allowZero=false) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 ||
        (!allowZero && v === 0) || v > 100000 ||
        Math.abs(v*100 - Math.round(v*100)) > 1e-7) return null;
    return Math.round(v*100);
  };
  const fmt = n => new Intl.NumberFormat(lt ? "lt-LT" : "en-IE", {
    style:"currency",currency:"EUR",minimumFractionDigits:0,maximumFractionDigits:2
  }).format(n/100);
  const safeStripeUrl = s => {
    if (typeof s !== "string" || !s) return null;
    try {
      const u = new URL(s);
      if (u.protocol !== "https:" || u.hostname !== "buy.stripe.com" ||
          u.port || u.username || u.password || u.search || u.hash ||
          !/^\/[A-Za-z0-9]+$/.test(u.pathname) || u.pathname.startsWith("/test_")) return null;
      return u.href;
    } catch (_) { return null; }
  };
  const safePolicy = s => typeof s === "string" && /^[a-z0-9][a-z0-9/_-]*\.html$/.test(s) && !s.includes("//") ? s : null;
  const bilingual = v => v && ["en","lt"].every(k => typeof v[k] === "string" && !!v[k].trim() && v[k].length <= 120);
  const p = cents(config.unitPrice), shipping = cents(config.shippingPrice,true);
  const addressOk = config.shippingCountry === "LT";
  const methodOk = bilingual(config.shippingMethod), deliveryOk = bilingual(config.deliveryEstimate);
  const sdOk = [8,16,32].includes(config.sdCapacityGb);
  const stockOk = Number.isInteger(config.readyStock) && config.readyStock > 0 && config.readyStock <= 100;
  const selfUrl = safeStripeUrl(config.shipToMeStripeUrl);
  const policies = [["sellerInfo",safePolicy(config.sellerInfoUrl)],["purchaseTerms",safePolicy(config.purchaseTermsUrl)],["privacyPolicy",safePolicy(config.privacyUrl)]];
  const open = config.enabled === true && config.currency === "EUR" && p !== null &&
    shipping !== null && addressOk && methodOk && deliveryOk && sdOk && stockOk &&
    config.stripeLimitVerified === true && config.productReady === true && config.sellerReady === true &&
    !!selfUrl && policies.every(([,url])=>url!==null);

  el("productDescription").textContent = text("Dual-core ESP32-S3, 3.49-inch IPS touchscreen (640 × 172), six-axis motion sensor, preinstalled TrapFan software. TRAP, MOSQUITO and FLY modes.","Dviejų branduolių ESP32-S3 procesorius, 3,49 colio IPS jutiklinis ekranas (640 × 172), šešių ašių judesio jutiklis, įdiegta TrapFan programinė įranga. TRAP, MOSQUITO ir FLY režimai.");
  el("bundleDisclosure").textContent = open ? text("Included: one tested and prepared TrapFanGun with software, installed battery, cardboard holder and "+config.sdCapacityGb+" GB microSD card.","Komplekte: vienas patikrintas ir paruoštas TrapFanGun su programine įranga, įdėta baterija, kartoniniu laikikliu ir "+config.sdCapacityGb+" GB microSD kortele.") : text("Planned pilot bundle: tested device, installed battery, cardboard holder and microSD card. Final capacity, contents and price still need confirmation.","Planuojama komplektacija: patikrintas įrenginys, įdėta baterija, kartoninis laikiklis ir microSD kortelė. Galutinė talpa, komplektacija bei kaina dar nepatvirtintos.");
  el("sdDisclosure").textContent = text("microSD is used for optional COACH export and other supported save features. Normal gameplay does not require one.","microSD naudojama COACH duomenų eksportui ir kitoms palaikomoms išsaugojimo funkcijoms. Įprastam žaidimui kortelė nebūtina.");
  el("salePrice").textContent = p !== null && config.currency === "EUR" ? fmt(p) : text("Price not confirmed","Kaina nepatvirtinta");
  const pending = text("To be confirmed","Bus patvirtinta");
  el("deliveryCountry").textContent = addressOk ? (open ? text("Lithuania","Lietuva") : text("Lithuania · planned","Lietuva · planuojama")) : pending;
  el("deliveryMethod").textContent = methodOk ? config.shippingMethod[lt?"lt":"en"] : pending;
  el("deliveryEstimate").textContent = deliveryOk ? config.deliveryEstimate[lt?"lt":"en"] : pending;
  el("deliveryPrice").textContent = shipping !== null && config.currency === "EUR" ? fmt(shipping) : pending;
  el("deliveryTotal").textContent = p !== null && shipping !== null && config.currency === "EUR" ? fmt(p+shipping) : pending;
  el("saleAvailability").textContent = open ? text("Limited stock · one device per order","Ribotas kiekis · vienas įrenginys užsakyme") : text("Indicative price · stock and bundle not confirmed","Orientacinė kaina · likutis ir komplektacija nepatvirtinti");
  el("checkoutSelf").hidden = !open;
  el("checkoutGift").hidden = true;
  el("checkoutGift").removeAttribute("href");
  // Configure the underlying Stripe Payment Link with quantity 1 and a limit
  // equal to the real stock. This front end is NOT an inventory/security layer.
  if (open) {
    el("checkoutSelf").href = selfUrl;
    el("saleStatus").textContent = text("Secure payment and delivery address are handled by Stripe. Verify the final total before paying.","Saugų mokėjimą ir pristatymo adresą surenka Stripe. Prieš mokėdami patikrinkite galutinę sumą.");
    el("shippingDisclosure").textContent = text("Delivery details and total for one device are shown below. The final price and delivery address are confirmed in Stripe checkout.","Žemiau pateikti vieno įrenginio pristatymo duomenys ir visa suma. Galutinė kaina ir pristatymo adresas patvirtinami Stripe mokėjimo puslapyje.");
    el("sellerDisclosure").textContent = text("Read the seller information, shipping and purchase terms, and privacy notice before placing an order.","Prieš užsakydami perskaitykite pardavėjo informaciją, pristatymo ir pirkimo sąlygas bei privatumo pranešimą.");
    el("policyLinks").hidden = false;
    for(const [id,url] of policies) {const u=new URL(url,location.href);u.searchParams.set("lang",lt?"lt":"en");el(id).href=u.href;}
  } else {
    el("checkoutSelf").removeAttribute("href");
    el("saleStatus").textContent = text("Checkout is not open yet. No payment or order is being accepted.","Pirkimas dar neatidarytas. Mokėjimai ir užsakymai nepriimami.");
    el("policyLinks").hidden = true;
  }
})();
