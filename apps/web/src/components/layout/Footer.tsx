import Link from "next/link";

const footerLinks = {
  Platform: [
    { name: "How It Works", href: "/how-it-works" },
    { name: "Pricing", href: "/pricing" },
    { name: "FAQ", href: "/faq" },
  ],
  Company: [
    { name: "About Us", href: "/about" },
    { name: "Contact", href: "/contact" },
  ],
  Legal: [
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Terms of Service", href: "/terms" },
    { name: "Cookie Policy", href: "/cookies" },
  ],
};

export function Footer() {
  return (
    <footer className="bg-foreground text-background">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-16">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-lg bg-background flex items-center justify-center">
                <span className="text-foreground font-bold text-xl">B</span>
              </div>
              <span className="font-bold text-xl">BuildMatch</span>
            </Link>
            <p className="text-background/60 text-sm leading-relaxed">
              Connecting builders with trusted subcontractors across Australia.
            </p>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="font-semibold mb-4">{category}</h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href as any}
                      className="text-sm text-background/60 hover:text-background transition-colors"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Tagline */}
        <div className="mt-12 pt-8 border-t border-background/20">
          <div className="text-center mb-6">
            <p className="text-2xl font-bold tracking-tight">BuildMatch</p>
            <p className="text-lg text-accent font-medium">BuildBetter</p>
          </div>
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-background/50">
              © {new Date().getFullYear()} BuildMatch. All rights reserved.
            </p>
            <p className="text-sm text-background/50">
              Made in Australia
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
