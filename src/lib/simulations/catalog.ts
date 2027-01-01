import type { Locale } from "@/lib/i18n/config";
import type { SubjectSlug } from "@/lib/catalog/subjects";

export type SimulationId =
  | "projectile-motion"
  | "simple-harmonic-motion"
  | "reaction-rate-kinetics"
  | "calculus-tangent-area";

export type SimulationDefinition = {
  id: SimulationId;
  subjectSlug: SubjectSlug;
  unitSlug: string;
  formula: string;
  title: Record<Locale, string>;
  description: Record<Locale, string>;
};

export const simulationCatalog: SimulationDefinition[] = [
  {
    id: "projectile-motion",
    subjectSlug: "physics",
    unitSlug: "mechanics",
    formula:
      "R = \\frac{v_0^2 \\sin(2\\theta)}{g}, \\quad H = \\frac{v_0^2 \\sin^2\\theta}{2g}",
    title: {
      en: "Projectile Motion & Trajectory",
      ta: "எறிய இயக்கம் மற்றும் பாதை",
    },
    description: {
      en: "Adjust launch speed and angle to inspect range, maximum height, and velocity components.",
      ta: "எறி வேகம் மற்றும் கோணத்தை மாற்றி வீச்சு, பெரும உயரம் மற்றும் வேகக் கூறுகளை ஆராயுங்கள்.",
    },
  },
  {
    id: "simple-harmonic-motion",
    subjectSlug: "physics",
    unitSlug: "oscillations-and-waves",
    formula: "a = -\\omega^2 x, \\quad v = \\pm \\omega \\sqrt{A^2 - x^2}",
    title: {
      en: "Simple Harmonic Motion (SHM)",
      ta: "எளிய இசை இயக்கம் (SHM)",
    },
    description: {
      en: "Explore displacement, velocity, and acceleration phase relationships with amplitude and angular frequency.",
      ta: "வீச்சு மற்றும் கோண மீடிறனுடன் இடப்பெயர்ச்சி, வேகம், ஆர்முடுகல் தொடர்புகளை ஆராயுங்கள்.",
    },
  },
  {
    id: "reaction-rate-kinetics",
    subjectSlug: "chemistry",
    unitSlug: "chemical-kinetics",
    formula: "k = A e^{-E_a / RT}",
    title: {
      en: "Reaction Rates & Activation Energy",
      ta: "தாக்க வீதமும் ஏவல் சக்தியும்",
    },
    description: {
      en: "Observe how temperature and catalysts shift the Maxwell-Boltzmann distribution relative to activation energy.",
      ta: "வெப்பநிலை மற்றும் ஊக்கி எவ்வாறு ஏவல் சக்திக்கு மேலுள்ள துணிக்கைகளின் வீதத்தை மாற்றுகின்றன என்பதைப் பாருங்கள்.",
    },
  },
  {
    id: "calculus-tangent-area",
    subjectSlug: "combined-mathematics",
    unitSlug: "differentiation",
    formula:
      "f'(x_0) = \\lim_{h \\to 0}\\frac{f(x_0+h)-f(x_0)}{h}, \\quad \\int_a^b f(x)\\,dx",
    title: {
      en: "Derivatives & Definite Integrals",
      ta: "வகைக்கெழு மற்றும் திட்டத் தொகையீடு",
    },
    description: {
      en: "Visualize tangent gradient at a point and Riemann area under a quadratic curve.",
      ta: "ஒரு புள்ளியில் தொடுகோட்டின் சாய்வையும் வளைகோட்டின் கீழுள்ள பரப்பளவையும் காட்சிப்படுத்துங்கள்.",
    },
  },
];

export function computeProjectileMetrics(
  v0: number,
  angleDeg: number,
  g = 9.8,
) {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = v0 * Math.cos(rad);
  const vy = v0 * Math.sin(rad);
  const timeOfFlight = (2 * vy) / g;
  const maxHeight = (vy * vy) / (2 * g);
  const range = vx * timeOfFlight;
  return { vx, vy, timeOfFlight, maxHeight, range };
}

export function computeShmPoint(amplitude: number, omega: number, t: number) {
  const x = amplitude * Math.cos(omega * t);
  const v = -amplitude * omega * Math.sin(omega * t);
  const a = -omega * omega * x;
  return { x, v, a };
}
