import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { LocalizedLink } from "@/components/LocalizedLink";
import { LanguageSwitchLink } from "@/components/LanguageSwitchLink";
import { localizePath } from "@/lib/localizedPath";
import { colocGeneveHref } from "@/lib/siteLinks";
import { applyHref, trackApplyClick } from "@/lib/houseContext";
import { OfferBanner } from "@/components/OfferBanner";

/**
 * VERSION 9: STONE & BRASS — CONDO PREMIUM
 * Navbar — stone palette, rounded-lg CTA, sticky with blur
 */

/**
 * Lien « Portail » / « Portal » du menu (ordinateur et mobile) : retiré le 30/11/2026 à la demande de Jérôme, qui le remettra
 * plus tard. Pour le remettre : `true`. La route /portail et l'espace résident ne changent pas.
 */
const SHOW_PORTAL_LINK = false;

export function NavbarV7() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { language } = useLanguage();
  const location = useLocation();
  // Lot A (Q9) : sur une page maison, le CTA porte ?property_interest=<slug>.
  const applyTo = applyHref(location.pathname);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 5);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // (Lot 2a, brief du 27/11/2026, §0.6, D9) Sur mobile (< 768 px), le bandeau d'offre défile avec la page et le menu reste
  // épinglé : l'en-tête fixe remonte de la hauteur du bandeau, au plus, à mesure qu'on défile (transform seulement, posé sur
  // le DOM après l'hydratation : ni décalage de mise en page, ni écart avec le HTML prérendu ; le script #lvc-offer et la
  // compensation --lvc-banner-h ne changent pas). Sur ordinateur, rien ne change.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const mobile = window.matchMedia("(max-width: 767px)");
    let frame = 0;
    const apply = () => {
      frame = 0;
      const banner = header.querySelector<HTMLElement>(".lvc-offer-banner");
      const bannerH = mobile.matches && banner && document.documentElement.classList.contains("lvc-offer-on") ? banner.offsetHeight : 0;
      const shift = Math.min(Math.max(window.scrollY, 0), bannerH);
      header.style.transform = shift > 0 ? `translateY(-${shift}px)` : "";
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    mobile.addEventListener?.("change", schedule);
    // Le bandeau peut disparaître (fermeture, navigation) : la classe html.lvc-offer-on suit, on recalcule.
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mobile.removeEventListener?.("change", schedule);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      header.style.transform = "";
    };
  }, []);

  const navLinks = [
    {
      // FR → article élu par Google (consolidation 07/07) ; EN → pilier conservé.
      path: colocGeneveHref(language),
      label: language === "en" ? "Shared Housing Geneva" : "Colocation Genève",
    },
    {
      path: "/nos-maisons",
      label: language === "en" ? "Our Houses" : "Nos Maisons",
    },
    {
      // (28/09/2026, décision Jérôme) Page money de l'intention « chambre libre » (cible Google
      // Ads, bloc offre « high ») : liée depuis toutes les pages, plus seulement le hero.
      path: "/chambres-disponibles",
      label: language === "en" ? "Available Rooms" : "Chambres disponibles",
    },
    { path: "/services", label: "Services" },
    { path: "/tarifs", label: language === "en" ? "Rates" : "Tarifs" },
    { path: "/blog", label: "Blog" },
  ];

  // Compare contre le chemin localisé : sur /en/tarifs, l'onglet « Rates » (path
  // neutre /tarifs) doit être actif.
  const isActive = (path: string) => location.pathname === localizePath(path, language);

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,box-shadow] duration-500 ${
        isScrolled
          ? "bg-white/95 backdrop-blur-md border-b border-[#E7E5E4] shadow-sm"
          : "bg-white/60 backdrop-blur-lg"
      }`}
    >
      {/* Offre « Pose tes valises avant l'hiver » (06/10/2026) — bandeau fin au-dessus de la barre,
          dans le <header> fixe (le shell [header…footer] du prérendu ne change pas). */}
      <OfferBanner />
      <nav className="container-custom">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <LocalizedLink to="/" className="flex items-center group">
            <img
              src="/logos/NEW Logo La Villa-14.png"
              alt={language === "en" ? "La Villa Coliving — premium coliving and shared housing near Geneva" : "La Villa Coliving — colocation et coliving premium près de Genève"}
              className="h-12 w-auto transition-transform duration-300 group-hover:scale-105"
            />
          </LocalizedLink>

          {/* Desktop Navigation — 6 entrées depuis « Chambres disponibles » (28/09/2026) :
              écart resserré de 1024 à 1279 px pour que « Blog » ne colle pas à « EN ». */}
          <div className="hidden lg:flex items-center gap-4 xl:gap-5">
            {navLinks.map((link) => (
              <LocalizedLink
                key={link.path}
                to={link.path}
                className={`relative text-sm transition-all duration-300 ${
                  isActive(link.path)
                    ? "text-[#44403C] font-medium"
                    : "text-[#1C1917] hover:text-[#44403C]"
                }`}
              >
                {link.label}
                {isActive(link.path) && (
                  <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[#44403C] rounded-full" />
                )}
              </LocalizedLink>
            ))}
          </div>

          {/* Right Section */}
          <div className="hidden lg:flex items-center gap-4">
            {/* Language Toggle — vrai lien crawlable vers la page miroir (08/10/2026) */}
            <LanguageSwitchLink className="text-sm text-[#78716C] hover:text-[#1C1917] transition-colors duration-300">
              {language === "en" ? "FR" : "EN"}
            </LanguageSwitchLink>

            {/* Portail (masqué depuis le 30/11/2026 : SHOW_PORTAL_LINK) */}
            {SHOW_PORTAL_LINK && (
              <LocalizedLink
                to="/portail"
                className="text-sm text-[#78716C] hover:text-[#1C1917] transition-all duration-300"
              >
                {language === "en" ? "Portal" : "Portail"}
              </LocalizedLink>
            )}
            {/* CTA Button */}
            <LocalizedLink
              to={applyTo}
              onClick={() => trackApplyClick("nav", location.pathname, language)}
              className="px-6 py-2.5 bg-[#44403C] text-white text-sm font-medium rounded-lg hover:bg-[#57534E] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44403C] focus-visible:ring-offset-2"
            >
              {language === "en" ? "Join us" : "Nous rejoindre"}
            </LocalizedLink>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="lg:hidden p-2 hover:bg-[#44403C]/10 rounded-lg transition-colors"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? (
              <X className="text-[#1C1917]" size={24} />
            ) : (
              <Menu className="text-[#1C1917]" size={24} />
            )}
          </button>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 right-0 bg-white border-b border-[#E7E5E4] shadow-[0_10px_40px_rgba(0,0,0,0.06)]">
            <div className="py-6 px-6 flex flex-col gap-2">
              {navLinks.map((link) => (
                <LocalizedLink
                  key={link.path}
                  to={link.path}
                  className={`text-lg py-3 px-4 rounded-lg transition-all duration-300 ${
                    isActive(link.path)
                      ? "text-[#44403C] font-medium bg-[#F5F2ED]"
                      : "text-[#1C1917] hover:text-[#44403C] hover:bg-[#FAF9F6]"
                  }`}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.label}
                </LocalizedLink>
              ))}
              {SHOW_PORTAL_LINK && (
                <LocalizedLink
                  to="/portail"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-lg py-3 px-4 rounded-lg text-[#78716C] hover:text-[#1C1917]"
                >
                  {language === "en" ? "Portal" : "Portail"}
                </LocalizedLink>
              )}
              <div className="flex items-center gap-4 pt-4 mt-4 border-t border-[#E7E5E4]">
                <LanguageSwitchLink className="text-sm text-[#78716C] px-4">
                  {language === "en" ? "FR" : "EN"}
                </LanguageSwitchLink>
                <LocalizedLink
                  to={applyTo}
                  onClick={() => { setIsMobileMenuOpen(false); trackApplyClick("nav_mobile", location.pathname, language); }}
                  className="flex-1 px-6 py-3 bg-[#44403C] text-white text-center font-medium rounded-lg hover:bg-[#57534E] transition-all duration-300"
                >
                  {language === "en" ? "Join us" : "Nous rejoindre"}
                </LocalizedLink>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
