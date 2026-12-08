// How every notification type looks. No imports from the app, so nothing can loop.
// One place that decides how every notification type looks.
export const KINDS = {
  new_order: { icon: "bag", tone: "gold", title: "New paid order" },
  payment_received: { icon: "shield", tone: "green", title: "Payment received" },
  delivery_code_generated: { icon: "shield", tone: "amber", title: "Buyer is ready to confirm" },
  payout_sent: { icon: "check", tone: "green", title: "Payout sent" },
  payout_needs_account: { icon: "alert", tone: "amber", title: "Add your payout account" },
  payout_held: { icon: "alert", tone: "amber", title: "Payout on hold" },
  delivery_requested: { icon: "bike", tone: "gold", title: "A rider was requested" },
  rider_approved: { icon: "check", tone: "green", title: "You are approved" },
  rider_rejected: { icon: "alert", tone: "red", title: "Identity review needs attention" },
  rider_verified: { icon: "check", tone: "green", title: "Seller confirmed you" },
  rider_left: { icon: "alert", tone: "amber", title: "Rider left the delivery" },
  review_request: { icon: "star", tone: "gold", title: "How did it go?" },
  review_received: { icon: "star", tone: "gold", title: "New review" },
  new_delivery_job: { icon: "bike", tone: "gold", title: "New delivery job" },
  delivery_accepted: { icon: "bike", tone: "gold", title: "Rider accepted" },
  delivery_picked_up: { icon: "package", tone: "blue", title: "Package picked up" },
  delivery_at_door: { icon: "door", tone: "amber", title: "Package at the door" },
  delivery_otp_ready: { icon: "shield", tone: "amber", title: "Your delivery code is ready" },
  delivery_completed: { icon: "check", tone: "green", title: "Delivery confirmed" },
  sale_completed: { icon: "check", tone: "green", title: "Sale complete" },
  delivery_cancelled_by_rider: { icon: "alert", tone: "red", title: "Rider cancelled" },
}
export const kindOf = type => KINDS[type] || { icon: "bell", tone: "gold", title: "Update" }
