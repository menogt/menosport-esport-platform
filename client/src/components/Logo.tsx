/**
 * The Meno Arena logo: a gladiator's mask that is also an M, in steel with lit eyes.
 * The files for print and social are in documents/brand. Change the shape in both places.
 */
const FACETS = [
  ["#f6f9f7", "M50 31L13 2L17 34L46 54L50 58Z"],
  ["#c3cec9", "M13 2L5 14L5 42L15 73L31 97L34 66L17 34Z"],
  ["#8d9a94", "M50 58L46 54L43 63L50 95Z"],
  ["#b3bfb9", "M50 31L87 2L83 34L54 54L50 58Z"],
  ["#7a8781", "M87 2L95 14L95 42L85 73L69 97L66 66L83 34Z"],
  ["#56625c", "M50 58L54 54L57 63L50 95Z"],
] as const;
const EYES = "M19 40L43 57L41 64L32 58ZM81 40L57 57L59 64L68 58Z";
const LETTERS = [
  [0, "M0 0H24L53 37L82 0H106V88L82 100V43L53 79L24 43V100L0 88Z"],
  [121, "M0 0H72L63 21H24V39H62L53 60H24V79H72L63 100H12L0 88Z"],
  [208, "M0 0H25L68 55V0H92V100H69L24 44V100L0 88Z"],
  [315, "M12 0H80L92 12V88L80 100H12L0 88V12ZM24 21V79H68V21Z"],
  [447, "M38 0H66L104 100H78L70 78H33L25 100H0ZM52 26L40 57H63Z"],
  [566, "M0 0H76L88 12V52L76 64L92 100H66L51 66H24V100L0 88ZM24 21V46H64V21Z"],
  [671, "M0 0H72L63 21H24V39H62L53 60H24V79H72L63 100H12L0 88Z"],
  [758, "M0 0H25L68 55V0H92V100H69L24 44V100L0 88Z"],
  [865, "M38 0H66L104 100H78L70 78H33L25 100H0ZM52 26L40 57H63Z"],
] as const;

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {FACETS.map(([color, d]) => <path key={d} d={d} fill={color} stroke={color} strokeWidth={0.4} />)}
      <path className="logo-eyes" d={EYES} fill="var(--arena-accent)" />
    </svg>
  );
}

/** "MENO ARENA" in lettering drawn for the logo. Takes the text colour. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 969 100" className={className} fill="currentColor" aria-hidden="true">
      {LETTERS.map(([x, d]) => <path key={x} transform={`translate(${x} 0)`} d={d} fillRule="evenodd" />)}
    </svg>
  );
}
