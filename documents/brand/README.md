# Meno Arena logo

A gladiator's mask that is also an M. The steel stays neutral and only the eyes are lit. The lettering was drawn for this logo, so there is no font to install or license.

| Use it for | File |
| --- | --- |
| Discord, YouTube, Facebook and other profile pictures | `profile-picture.png` |
| Dark backgrounds, such as stream overlays and video | `logo-on-dark.svg`, or `logo-on-dark.png` where SVG is not accepted |
| White or light backgrounds, such as documents and invoices | `logo-on-light.svg` |
| Photos and busy backgrounds | `logo-white.svg` |
| Square or tall spaces, such as posters | `logo-stacked.svg` |
| The mask alone | `mark-steel.svg` or `mark-steel.png` |
| One-colour printing, such as shirts, stamps and engraving | `mark-black.svg` or `mark-white.svg` |

SVG files stay sharp at any size, so prefer them for print.

## Keep it recognisable

- Leave empty space around the logo, at least half the width of the mask.
- Use the mask alone below about 120 pixels wide. The lettering gets too small to read there.
- Do not recolour the mask, stretch it, tilt it, or add a shadow or outline.

## Colours

| Name | Value | Meaning on the site |
| --- | --- | --- |
| Arena black | `#0a0d0c` | Background |
| Steel white | `#eef3f0` | Text |
| Amber | `#ffa31a` | Winners, the main button, the eyes |
| Blue | `#28b4ff` | Home side |
| Red | `#ff3b47` | Away side, live |
| Green | `#1fe3a0` | Joining |

Headlines are set in Big Shoulders Display, everything else in Onest. Both are free to use, also commercially. The files and their licences are in `client/public/fonts`.

## Changing the logo

The site draws the logo from `client/src/components/Logo.tsx`, and the intro has its own copy in `client/index.html` because it starts before the site has loaded. The browser tab icon, phone icon and share picture are `favicon.svg`, `apple-touch-icon.png` and `social.png` in `client/public`. Change them together.
