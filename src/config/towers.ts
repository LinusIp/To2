// Painted topic-tower art (Buddy UI v2, mockup 4-mavzu-minorasi.png) + the road traced on it.
// `road` = the painted road's centre line, BOTTOM → TOP (dock → castle gate), as fractions (0..1) of the image's width
// and height. It was traced from the road's colour in tower-kasrlar.webp (1024 × 1536) and checked by an overlay;
// lesson stops are spread up it evenly by height (placeStops in src/lib/learning/tower.ts).
export interface TowerArt {
  id: string;
  image: string;
  width: number;
  height: number;
  /** shown at this many times the column's width, centred (the sides are only sky) — the mockup's framing */
  zoom: number;
  road: [number, number][];
}

export const TOWER_KASRLAR: TowerArt = {
  id: "kasrlar",
  image: "/art/tower-kasrlar.webp",
  width: 1024,
  height: 1536,
  // Mockup v2 shows the full art width with sky margins (baseline 4), but it has 8 lessons and Kasrlar has 10: below
  // 1.25 two neighbouring 48 px stops (≥ 44 px tap targets) touch on a 360 px phone (tower.test.ts "never overlap").
  zoom: 1.25,
  road: [
    [0.465, 0.911], [0.492, 0.899], [0.53, 0.891], [0.558, 0.883], [0.578, 0.876], [0.587, 0.86], [0.568, 0.848], [0.543, 0.84],
    [0.512, 0.833], [0.479, 0.825], [0.451, 0.817], [0.431, 0.809], [0.423, 0.794], [0.44, 0.778], [0.458, 0.77], [0.486, 0.762],
    [0.522, 0.755], [0.56, 0.747], [0.596, 0.739], [0.627, 0.731], [0.652, 0.723], [0.67, 0.712], [0.657, 0.696], [0.637, 0.688],
    [0.605, 0.68], [0.561, 0.673], [0.534, 0.669], [0.507, 0.665], [0.479, 0.661], [0.451, 0.657], [0.427, 0.653], [0.392, 0.645],
    [0.368, 0.637], [0.366, 0.622], [0.384, 0.614], [0.417, 0.606], [0.438, 0.602], [0.463, 0.598], [0.491, 0.594], [0.519, 0.59],
    [0.548, 0.587], [0.575, 0.583], [0.6, 0.579], [0.623, 0.575], [0.656, 0.567], [0.678, 0.555], [0.668, 0.54], [0.648, 0.532],
    [0.617, 0.524], [0.576, 0.516], [0.552, 0.512], [0.527, 0.508], [0.502, 0.505], [0.478, 0.501], [0.457, 0.497], [0.422, 0.489],
    [0.403, 0.477], [0.418, 0.465], [0.453, 0.458], [0.477, 0.454], [0.506, 0.45], [0.538, 0.446], [0.57, 0.442], [0.599, 0.438],
    [0.625, 0.434], [0.646, 0.43], [0.673, 0.423], [0.679, 0.407], [0.652, 0.395], [0.621, 0.387], [0.579, 0.38], [0.554, 0.376],
    [0.529, 0.372], [0.502, 0.368], [0.481, 0.364], [0.459, 0.36], [0.431, 0.352], [0.435, 0.337], [0.467, 0.329], [0.509, 0.321],
    [0.532, 0.317], [0.567, 0.309], [0.587, 0.301], [0.567, 0.286], [0.553, 0.274], [0.564, 0.215], [0.61, 0.208], [0.629, 0.2],
    [0.602, 0.184], [0.56, 0.176], [0.539, 0.173], [0.512, 0.165], [0.503, 0.157],
  ],
};

/** One painted tower exists today; every section uses it until more art lands (add `section slug → art` here). */
export const TOWER_ART_BY_SECTION: Record<string, TowerArt> = {};

export function towerArtFor(sectionSlug: string): TowerArt {
  return TOWER_ART_BY_SECTION[sectionSlug] ?? TOWER_KASRLAR;
}
