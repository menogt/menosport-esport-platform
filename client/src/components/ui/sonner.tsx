import { Toaster as Sonner, type ToasterProps } from "sonner";

/** The site only has a dark palette, so toasts don't follow the visitor's system theme. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="dark"
    className="toaster group"
    toastOptions={{ classNames: { description: "!text-white/75" } }}
    style={
      {
        fontFamily: "var(--font-sans)",
        "--normal-bg": "var(--color-arena-lift)",
        "--normal-text": "var(--color-arena-text)",
        "--normal-border": "var(--color-border)",
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster };
