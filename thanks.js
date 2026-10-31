// The page Stripe Checkout sends a buyer back to (https://keypress.download/thanks.html, set by the
// account service's checkout route): ?checkout=success, ?checkout=success&credits=150 for added
// credits, or ?checkout=cancelled. It reads its own address only: nothing is sent anywhere and no
// third-party code is involved. Any other address shows the page's neutral state.

const CREDITS = /^[1-9]\d{0,4}$/;

/** Which state an address asks for: {state: 'paid' | 'credits' | 'cancelled' | 'none', credits?}. */
export function thanksState(search) {
  let params;
  try { params = new URLSearchParams(search ?? ''); } catch { return {state: 'none'}; }
  const checkout = params.get('checkout');
  if (checkout === 'cancelled') return {state: 'cancelled'};
  if (checkout !== 'success') return {state: 'none'};
  const credits = params.get('credits');
  return credits !== null && CREDITS.test(credits) ? {state: 'credits', credits: Number(credits)} : {state: 'paid'};
}

/** Reveals the section for the address, and writes the number of credits as text, never markup. */
export function showThanks(root, search) {
  const {state, credits} = thanksState(search);
  for (const section of root.querySelectorAll('[data-state]')) section.hidden = section.dataset.state !== state;
  if (state === 'credits') for (const slot of root.querySelectorAll('[data-credits]')) slot.textContent = `${credits} ${credits === 1 ? 'credit' : 'credits'}`;
  return state;
}

if (typeof document !== 'undefined') showThanks(document, location.search);
