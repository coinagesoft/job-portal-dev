"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useToast } from "@/components/Toast";
import { validateCandidateCoupon } from "@/services/candidate/candidateAuthService";
import { getVisitorPaymentRegion } from "@/services/candidate/visitorCountryService";
import {
  getCandidateMembershipStatus,
  createCandidateMembershipOrder,
  createCandidateMembershipPayPalOrder,
  captureCandidateMembershipPayPal,
  activateCandidateMembership,
} from "@/services/candidate/candidateMembershipService";

const PAYPAL_CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "";

const unwrap = (res) => {
  const d = res?.data;
  if (d && typeof d === "object" && d.data && typeof d.data === "object") {
    return d.data;
  }
  return d;
};

const formatMoney = (amount, currency = "INR") => {
  const n = Number(amount || 0);
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
};

const CandidateMembershipModal = ({
  show = false,
  onClose,
  onActivated,
  candidateName = "",
  candidateEmail = "",
  candidatePhone = "",
}) => {
  const showToast = useToast();

  const [statusLoading, setStatusLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [visitorRegion, setVisitorRegion] = useState("");
  const [paying, setPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponFinalAmount, setCouponFinalAmount] = useState(null);

  // PayPal SDK state
  const [payPalReady, setPayPalReady] = useState(false);
  const payPalContainerRef = useRef(null);
  const payPalCtxRef = useRef({});
  const payPalOrderMetaRef = useRef({});

  const isPayPal = status?.paymentGateway === "PayPal";
  const currency = status?.currency || (isPayPal ? "USD" : "INR");
  const baseAmount = Number(status?.amount || 0);
  const finalAmount =
    couponApplied && couponFinalAmount !== null
      ? Number(couponFinalAmount)
      : baseAmount;
  const activeCoupon = couponApplied ? couponCode.trim().toUpperCase() : "";

  // Reset and load membership status whenever the modal opens
  useEffect(() => {
    if (!show) return;

    let cancelled = false;
    setErrorMsg("");
    setCouponCode("");
    setCouponApplied(false);
    setCouponMessage("");
    setCouponDiscount(0);
    setCouponFinalAmount(null);

    const loadStatus = async () => {
      try {
        setStatusLoading(true);
        const res = await getCandidateMembershipStatus();
        const data = unwrap(res);
        if (cancelled) return;

        setStatus(data);

        if (data?.isMember || data?.paymentRequired === false) {
          onActivated?.();
          return;
        }

        if (data?.paymentGateway === "PayPal" && !data?.region) {
          try {
            const rd = await getVisitorPaymentRegion();
            if (!cancelled && rd?.region) {
              setVisitorRegion(rd.region);
            }
          } catch {
            // Optional fallback for coupon region
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err?.response?.data?.message ||
              "Unable to load membership details. Please try again."
          );
        }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    };

    loadStatus();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  // Load PayPal SDK when needed
  useEffect(() => {
    if (!show || !isPayPal) return;
    if (!PAYPAL_CLIENT_ID) {
      setErrorMsg("PayPal is not configured (missing NEXT_PUBLIC_PAYPAL_CLIENT_ID).");
      return;
    }
    if (typeof window !== "undefined" && window.paypal) {
      setPayPalReady(true);
      return;
    }
    const existing = document.getElementById("candidate-paypal-sdk");
    if (existing) {
      existing.addEventListener("load", () => setPayPalReady(true));
      return;
    }
    const script = document.createElement("script");
    script.id = "candidate-paypal-sdk";
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      PAYPAL_CLIENT_ID
    )}&currency=${encodeURIComponent(currency)}&intent=capture&components=buttons`;
    script.async = true;
    script.onload = () => setPayPalReady(true);
    script.onerror = () =>
      setErrorMsg("Could not load PayPal. Please refresh and try again.");
    document.body.appendChild(script);
  }, [show, isPayPal, currency]);

  payPalCtxRef.current = {
    activeCoupon,
    planId: status?.planId,
  };

  // Render PayPal buttons
  useEffect(() => {
    if (
      !show ||
      !isPayPal ||
      !payPalReady ||
      !status?.planId ||
      !payPalContainerRef.current ||
      typeof window === "undefined" ||
      !window.paypal?.Buttons
    ) {
      return;
    }

    const container = payPalContainerRef.current;
    container.innerHTML = "";

    const buttons = window.paypal.Buttons({
      style: { layout: "vertical", shape: "rect", label: "pay" },
      createOrder: async () => {
        setPaying(true);
        setErrorMsg("");
        const ctx = payPalCtxRef.current;
        const res = await createCandidateMembershipPayPalOrder({
          couponCode: ctx.activeCoupon || null,
        });
        const order = unwrap(res);
        if (!order?.success || !order?.payPalOrderId) {
          setPaying(false);
          throw new Error(order?.message || "Unable to create PayPal order.");
        }
        payPalOrderMetaRef.current = { planId: order.planId || ctx.planId };
        return order.payPalOrderId;
      },
      onApprove: async (approval) => {
        try {
          setPaying(true);
          setErrorMsg("");
          const captureRes = await captureCandidateMembershipPayPal({
            payPalOrderId: approval.orderID,
          });
          const captured = unwrap(captureRes);
          if (!captured?.success) {
            throw new Error(
              captured?.message || "PayPal payment could not be confirmed."
            );
          }

          const ctx = payPalCtxRef.current;
          const activateRes = await activateCandidateMembership({
            planId: payPalOrderMetaRef.current.planId || ctx.planId,
            couponCode: ctx.activeCoupon || null,
            payPalOrderId: approval.orderID,
          });
          const activated = unwrap(activateRes);
          if (activated?.success === false) {
            throw new Error(
              activated?.message || "Failed to activate membership."
            );
          }

          showToast("Registration fee paid! Continuing your application…", "success");
          await onActivated?.();
        } catch (err) {
          const msg =
            err?.response?.data?.message ||
            err?.message ||
            "PayPal payment could not be confirmed.";
          setErrorMsg(msg);
          showToast(msg, "error");
        } finally {
          setPaying(false);
        }
      },
      onCancel: () => {
        setPaying(false);
        setErrorMsg("Payment window closed before completion.");
      },
      onError: (err) => {
        setPaying(false);
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "PayPal payment failed. Please try again.";
        setErrorMsg(msg);
        showToast(msg, "error");
      },
    });

    buttons.render(container).catch((e) => {
      console.error("PayPal buttons render failed", e);
    });

    return () => {
      try {
        buttons.close();
      } catch {
        /* already closed */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, isPayPal, payPalReady, status?.planId, activeCoupon]);

  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setCouponMessage("Please enter a coupon code.");
      return;
    }
    if (!status?.planId) {
      setCouponMessage("Membership plan is not available.");
      return;
    }

    try {
      setCouponLoading(true);
      setCouponMessage("");
      const region =
        status?.region || (isPayPal ? visitorRegion : "in") || "in";

      const response = await validateCandidateCoupon({
        code,
        planType: "Candidate",
        planId: status.planId,
        region,
      });

      const result = unwrap(response);

      if (!result?.isValid) {
        setCouponApplied(false);
        setCouponDiscount(0);
        setCouponFinalAmount(null);
        setCouponMessage(result?.message || "Invalid or expired coupon.");
        return;
      }

      setCouponCode(code);
      setCouponApplied(true);
      setCouponDiscount(Number(result.discountAmount || 0));
      setCouponFinalAmount(Number(result.finalAmount ?? baseAmount));
      setCouponMessage(result.message || "Coupon applied successfully.");
    } catch (err) {
      setCouponApplied(false);
      setCouponDiscount(0);
      setCouponFinalAmount(null);
      setCouponMessage(
        err?.response?.data?.message ||
          "Unable to validate coupon. Please try again."
      );
    } finally {
      setCouponLoading(false);
    }
  };

  const clearCoupon = () => {
    setCouponCode("");
    setCouponApplied(false);
    setCouponMessage("");
    setCouponDiscount(0);
    setCouponFinalAmount(null);
  };

  const handleRazorpayPay = async () => {
    if (typeof window === "undefined" || !window.Razorpay) {
      setErrorMsg("Payment gateway is loading. Please try again in a moment.");
      return;
    }

    try {
      setPaying(true);
      setErrorMsg("");

      const orderRes = await createCandidateMembershipOrder({
        couponCode: activeCoupon || null,
      });
      const order = unwrap(orderRes);

      if (!order?.success) {
        setErrorMsg(order?.message || "Unable to create payment order.");
        setPaying(false);
        return;
      }

      const activeKey =
        order.razorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
      if (!activeKey) {
        setErrorMsg("Razorpay key is missing.");
        setPaying(false);
        return;
      }

      const options = {
        key: activeKey,
        amount: order.finalAmountPaise,
        currency: order.currency || currency,
        order_id: order.orderId,
        name: "Job Box",
        description: status?.planName || "Candidate Registration Fee",
        handler: async (response) => {
          try {
            const activateRes = await activateCandidateMembership({
              planId: order.planId || status?.planId,
              couponCode: activeCoupon || null,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            const activated = unwrap(activateRes);
            if (activated?.success === false) {
              throw new Error(
                activated?.message || "Payment verification failed."
              );
            }

            showToast("Registration fee paid! Continuing your application…", "success");
            await onActivated?.();
          } catch (err) {
            const msg =
              err?.response?.data?.message ||
              err?.message ||
              "Payment verification failed.";
            setErrorMsg(msg);
            showToast(msg, "error");
          } finally {
            setPaying(false);
          }
        },
        prefill: {
          name: candidateName || undefined,
          email: candidateEmail || undefined,
          contact: candidatePhone || undefined,
        },
        theme: { color: "#ff9900" },
        modal: {
          ondismiss: () => {
            setPaying(false);
            setErrorMsg("Payment window closed before completion.");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setPaying(false);
        const msg =
          resp?.error?.description || "Payment failed. Please try again.";
        setErrorMsg(msg);
        showToast(msg, "error");
      });
      rzp.open();
    } catch (err) {
      setPaying(false);
      setErrorMsg(
        err?.response?.data?.message || "Payment initialization failed."
      );
    }
  };

  if (!show) return null;

  return (
    <>
      {!isPayPal && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />
      )}

      <div
        className="modal-backdrop fade show"
        onClick={() => !paying && onClose?.()}
        style={{ zIndex: 1060 }}
        aria-hidden="true"
      />
      <div
        className="modal fade show d-block"
        role="dialog"
        aria-modal="true"
        style={{ zIndex: 1070 }}
      >
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 480 }}>
          <div
            className="modal-content"
            style={{
              borderRadius: 16,
              border: "none",
              boxShadow: "0 20px 60px rgba(18, 35, 89, 0.2)",
              overflow: "hidden",
            }}
          >
            <div className="modal-body p-4">
              <div className="d-flex justify-content-between align-items-start mb-3">
                <div>
                  <span
                    className="font-xs fw-600"
                    style={{
                      color: "#ff9900",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    One-Time Registration Fee
                  </span>
                  <h5 className="mb-0 mt-1 color-brand-1">
                    Candidate Registration Fee
                  </h5>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={paying}
                  onClick={() => !paying && onClose?.()}
                />
              </div>

              <p className="font-sm color-text-paragraph-2 mb-3">
                Complete your one-time registration fee to apply for jobs
                across the portal. Once paid, you can apply to any eligible job
                without paying again.
              </p>

              {statusLoading ? (
                <div className="text-center py-4">
                  <p className="font-sm color-text-paragraph-2 mb-0">
                    Loading membership details…
                  </p>
                </div>
              ) : (
                <>
                  {status?.planId && (
                    <div
                      style={{
                        background: "#F8FAFF",
                        border: "1px solid rgba(18, 35, 89, 0.08)",
                        borderRadius: 12,
                        padding: "14px 16px",
                        marginBottom: 16,
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="font-sm color-text-paragraph">Plan</span>
                        <strong className="font-sm color-brand-1">
                          {status.planName || "Candidate Membership"}
                        </strong>
                      </div>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="font-sm color-text-paragraph">Fee</span>
                        <strong className="font-sm color-brand-1">
                          {formatMoney(baseAmount, currency)}
                        </strong>
                      </div>
                      {couponApplied && couponDiscount > 0 && (
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="font-sm" style={{ color: "#3B6D11" }}>
                            Discount ({activeCoupon})
                          </span>
                          <strong className="font-sm" style={{ color: "#3B6D11" }}>
                            − {formatMoney(couponDiscount, currency)}
                          </strong>
                        </div>
                      )}
                      <div
                        className="d-flex justify-content-between align-items-center pt-2"
                        style={{ borderTop: "1px solid rgba(18, 35, 89, 0.08)" }}
                      >
                        <span className="font-md fw-600 color-brand-1">
                          Total Payable
                        </span>
                        <strong
                          className="color-brand-1"
                          style={{ fontSize: 18 }}
                        >
                          {formatMoney(finalAmount, currency)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* Coupon Code */}
                  {status?.planId && (
                    <div className="mb-3">
                      <label className="font-xs fw-600 color-text-paragraph mb-1 d-block">
                        Have a coupon code?
                      </label>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Enter coupon code"
                          value={couponCode}
                          disabled={couponApplied || couponLoading || paying}
                          style={{ flex: 1, textTransform: "uppercase" }}
                          onChange={(e) => {
                            setCouponCode(e.target.value.toUpperCase());
                            setCouponApplied(false);
                            setCouponMessage("");
                            setCouponDiscount(0);
                            setCouponFinalAmount(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (!couponApplied) handleApplyCoupon();
                            }
                          }}
                        />
                        {couponApplied ? (
                          <button
                            type="button"
                            className="btn btn-border btn-sm"
                            disabled={paying}
                            onClick={clearCoupon}
                            style={{ minWidth: 84 }}
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-default btn-sm"
                            disabled={
                              !couponCode.trim() || couponLoading || paying
                            }
                            onClick={handleApplyCoupon}
                            style={{ minWidth: 84 }}
                          >
                            {couponLoading ? "Checking…" : "Apply"}
                          </button>
                        )}
                      </div>
                      {couponMessage && (
                        <p
                          className="font-xs mb-0 mt-1"
                          style={{
                            color: couponApplied ? "#3B6D11" : "#A32D2D",
                          }}
                        >
                          {couponMessage}
                        </p>
                      )}
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      className="font-xs mb-3 p-2"
                      style={{
                        color: "#A32D2D",
                        background: "#FFF5F5",
                        border: "1px solid rgba(163, 45, 45, 0.25)",
                        borderRadius: 8,
                      }}
                    >
                      {errorMsg}
                    </div>
                  )}

                  {isPayPal ? (
                    <div>
                      <div
                        ref={payPalContainerRef}
                        style={{
                          opacity: paying ? 0.6 : 1,
                          pointerEvents: paying ? "none" : "auto",
                        }}
                      />
                      {!payPalReady && (
                        <p className="font-xs color-text-paragraph-2 text-center mb-0">
                          Loading PayPal…
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-default w-100"
                      disabled={paying || !status?.planId}
                      onClick={handleRazorpayPay}
                      style={{ padding: "12px 16px", fontWeight: 600 }}
                    >
                      {paying
                        ? "Processing payment…"
                        : `Pay ${formatMoney(finalAmount, currency)} & Continue`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default CandidateMembershipModal;
