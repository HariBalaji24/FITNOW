import front from "../assets/body/f0.webp";
import back from "../assets/body/f4.webp";
import frontMask from "../assets/body/mask_front.png";
import backMask from "../assets/body/mask_back.png";

export const CANVAS = { w: 400, h: 580 };

/* Outline of each muscle on the photo, in canvas px. `mirror` draws the same shape on the other side.
   Part ids match lib/anatomy.js. Later shapes sit on top of earlier ones. */
const P = (id, pts, mirror = true) => ({ id, pts, mirror });

export const VIEWS = {
  Front: {
    img: front,
    mask: frontMask,
    shapes: [
      P("quads", [[146, 290], [178, 290], [184, 330], [186, 370], [175, 382], [158, 382], [148, 362], [143, 330], [142, 300]]),
      P("inner-thigh", [[178, 288], [198, 290], [196, 330], [190, 362], [186, 372], [184, 330]]),
      P("calves", [[152, 400], [180, 400], [182, 430], [178, 470], [168, 505], [160, 518], [148, 518], [142, 495], [138, 455], [138, 430], [145, 410]]),
      P("obliques", [[153, 172], [180, 176], [182, 235], [178, 248], [165, 245], [158, 215]]),
      P("abs", [[182, 172], [218, 172], [220, 200], [218, 232], [200, 242], [182, 232], [180, 200]], false),
      P("upper-chest", [[153, 130], [175, 122], [198, 124], [198, 143], [176, 146], [155, 142]]),
      P("mid-chest", [[155, 142], [176, 146], [198, 143], [198, 165], [178, 169], [160, 160], [152, 148]]),
      P("traps", [[184, 100], [166, 108], [144, 118], [165, 122], [186, 112]]),
      P("biceps", [[121, 165], [110, 195], [100, 225], [115, 238], [125, 230], [138, 205], [147, 170], [134, 172]]),
      P("forearms", [[99, 228], [116, 237], [122, 243], [110, 262], [96, 274], [78, 274], [84, 252]]),
      P("side-delts", [[143, 119], [130, 127], [123, 142], [124, 160], [133, 170], [138, 150], [140, 130]]),
      P("front-delts", [[143, 119], [140, 130], [138, 150], [133, 170], [145, 168], [152, 150], [152, 132]]),
    ],
  },
  Back: {
    img: back,
    mask: backMask,
    shapes: [
      P("hamstrings", [[143, 298], [195, 298], [195, 330], [186, 368], [184, 388], [158, 390], [150, 370], [143, 335]]),
      P("calves", [[153, 398], [178, 400], [180, 430], [172, 470], [165, 505], [158, 525], [146, 525], [140, 500], [133, 460], [136, 430], [146, 408]]),
      P("glutes", [[153, 236], [180, 230], [198, 236], [200, 270], [198, 298], [172, 300], [156, 282], [152, 255]]),
      P("lats", [[152, 160], [176, 174], [188, 196], [188, 224], [168, 228], [156, 200]]),
      P("lower-back", [[187, 196], [213, 196], [216, 226], [200, 232], [184, 226]], false),
      P("traps", [[186, 100], [214, 100], [252, 114], [236, 128], [214, 134], [200, 128], [186, 134], [164, 128], [148, 114]], false),
      P("mid-back", [[186, 134], [200, 128], [214, 134], [224, 150], [222, 172], [200, 180], [178, 172], [176, 150]], false),
      P("rotator-cuff", [[156, 138], [174, 136], [178, 158], [164, 168], [154, 156]]),
      P("rear-delts", [[140, 114], [152, 118], [158, 135], [152, 150], [134, 158], [124, 145], [126, 128]]),
      P("triceps", [[122, 158], [146, 164], [142, 190], [134, 216], [112, 224], [100, 218], [104, 190]]),
      P("forearms", [[100, 222], [116, 226], [122, 240], [108, 262], [94, 274], [78, 270], [84, 248]]),
    ],
  },
};

const flip = (pts) => pts.map(([x, y]) => [400 - x, y]);
/* Grow a shape a little about its centre; the body mask trims whatever spills past the silhouette. */
const grow = (pts, k = 1.06) => {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
};
const d = (pts) => `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join("L")}Z`;

/* SVG path string(s) for a shape, plus its centre, used to place the pop-up. */
export const outline = (s) => {
  const g = grow(s.pts);
  const paths = [d(g)];
  if (s.mirror) paths.push(d(flip(g)));
  const cx = s.pts.reduce((a, p) => a + p[0], 0) / s.pts.length;
  const cy = s.pts.reduce((a, p) => a + p[1], 0) / s.pts.length;
  return { paths, cx, cy };
};

export const viewOfPart = (id) => Object.keys(VIEWS).find((v) => VIEWS[v].shapes.some((s) => s.id === id));
