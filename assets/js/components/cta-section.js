/**
 * <cta-section></cta-section>
 *
 * "Let's work together" block used at the bottom of several pages.
 * Override copy per page with attributes:
 *   <cta-section heading="..." text="..." button="..." href="..."></cta-section>
 * With no href, the button goes to the free audit form (/audit/), which
 * routes people to the calendar. Add the `book` attribute to open the
 * Cal.com popup instead (see booking.js).
 */

class CtaSection extends HTMLElement {
  connectedCallback() {
    const heading = this.getAttribute("heading") || "Let's work together";
    const text =
      this.getAttribute("text") ||
      "Join our subscription service and get your dream website designed and launched by experts. Start today, scale tomorrow!";
    const button = this.getAttribute("button") || "Book your free intro call";
    const root = document.documentElement.dataset.root || "";
    const href = this.getAttribute("href") || `${root}audit/`;
    const book = this.hasAttribute("book");
    const linkAttrs = book ? ' target="_blank" rel="noopener" data-book' : "";

    this.innerHTML = `
      <section class="section" aria-labelledby="cta-heading">
        <div class="container">
          <div class="cta surface" data-reveal>
            <span class="badge"><span class="badge__dot"></span>Now booking site projects for Q4</span>
            <h2 id="cta-heading">${heading}</h2>
            <p class="lead">${text}</p>
            <a class="btn btn--primary" href="${href}"${linkAttrs}>${button}</a>
          </div>
        </div>
      </section>`;
  }
}

customElements.define("cta-section", CtaSection);
