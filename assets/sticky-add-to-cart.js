/**
 * <sticky-add-to-cart>
 *
 * Mobile-only sticky add-to-cart bar. Reveals itself once the main product
 * submit button scrolls out of view (IntersectionObserver) and proxies its
 * click to the real <product-form> submit button, so all of Dawn's existing
 * variant/AJAX/error logic is reused — no cart logic is duplicated here.
 *
 * Price and button state (label + disabled) are mirrored from the live
 * server-rendered nodes via MutationObserver, so variant changes and
 * sold-out states stay in sync without any price formatting in JS.
 *
 * Liquid wiring (data attributes):
 *   data-section-id  — used to locate #ProductSubmitButton-<id> and #price-<id>
 */
class StickyAddToCart extends HTMLElement {
  connectedCallback() {
    const { sectionId } = this.dataset;

    this.mainButton = document.getElementById(`ProductSubmitButton-${sectionId}`);
    this.priceSource = document.getElementById(`price-${sectionId}`);
    this.priceTarget = this.querySelector('[data-sticky-price]');
    this.stickyButton = this.querySelector('[data-sticky-add]');
    this.stickyLabel = this.querySelector('[data-sticky-label]');

    // Without a real submit button there is nothing to proxy to — bail out.
    if (!this.mainButton || !this.stickyButton) return;

    this.handleStickyClick = this.handleStickyClick.bind(this);
    this.stickyButton.addEventListener('click', this.handleStickyClick);

    this.observeMainButtonVisibility();
    this.observePrice();
    this.observeButtonState();

    this.syncPrice();
    this.syncButtonState();
  }

  disconnectedCallback() {
    this.visibilityObserver?.disconnect();
    this.priceObserver?.disconnect();
    this.buttonObserver?.disconnect();
    this.stickyButton?.removeEventListener('click', this.handleStickyClick);
  }

  // Show the bar only once the main CTA has scrolled OUT of view past the top
  // of the viewport — not while it's still below the fold on first load.
  observeMainButtonVisibility() {
    this.visibilityObserver = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        this.classList.toggle('is-visible', scrolledPast);
      },
      { threshold: 0 }
    );
    this.visibilityObserver.observe(this.mainButton);
  }

  // Re-mirror the price whenever the live price block re-renders (variant change).
  observePrice() {
    if (!this.priceSource || !this.priceTarget) return;
    this.priceObserver = new MutationObserver(() => this.syncPrice());
    this.priceObserver.observe(this.priceSource, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  // Re-mirror the label/disabled state when the main button changes (sold out, etc.).
  observeButtonState() {
    this.buttonObserver = new MutationObserver(() => this.syncButtonState());
    this.buttonObserver.observe(this.mainButton, {
      attributes: true,
      attributeFilter: ['disabled'],
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  // Clone the server-rendered price markup (Liquid handles all formatting).
  syncPrice() {
    if (!this.priceSource || !this.priceTarget) return;
    const clone = this.priceSource.cloneNode(true);
    // Strip ids so the clone never duplicates ids already in the document.
    for (const node of clone.querySelectorAll('[id]')) node.removeAttribute('id');
    this.priceTarget.replaceChildren(...clone.childNodes);
  }

  syncButtonState() {
    this.stickyButton.disabled = this.mainButton.hasAttribute('disabled');

    const mainLabel = this.mainButton.querySelector('span');
    if (mainLabel && this.stickyLabel) {
      this.stickyLabel.textContent = mainLabel.textContent.trim();
    }
  }

  handleStickyClick(event) {
    event.preventDefault();
    // Delegate to the real submit button — keeps variant + AJAX cart logic in one place.
    this.mainButton.click();
  }
}

if (!customElements.get('sticky-add-to-cart')) {
  customElements.define('sticky-add-to-cart', StickyAddToCart);
}
