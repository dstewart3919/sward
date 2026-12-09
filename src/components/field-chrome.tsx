import { useState, type ReactNode } from "react";
import { Eye, Hand, RotateCcw, SunMedium, Wind } from "lucide-react";
import { requestCameraReset } from "@/grass/camera-reset";
import {
  SPECIES_LABEL,
  SPECIES_ORDER,
  STUDY_LABEL,
  STUDY_NOTE,
  STUDY_ORDER,
  useField,
  type RepMode,
  type SpeciesId,
} from "@/grass/field-store";

const REPS: { id: RepMode; label: string }[] = [
  { id: "hybrid", label: "Hybrid" },
  { id: "blades", label: "Blades" },
  { id: "tufts", label: "Tufts" },
  { id: "texture", label: "Texture" },
  { id: "strands", label: "Strands" },
  { id: "shells", label: "Shells" },
  { id: "impostors", label: "Impostors" },
  { id: "fins", label: "Fins" },
  { id: "volume", label: "Volume" },
];

const METHOD: Record<RepMode, string> = {
  hybrid: "Near blades, mid tufts, far texture.",
  blades: "Curved ribbons only, in clumps of five.",
  tufts: "Crossed alpha cards. The GPU Gems tuft.",
  texture: "Four parallax slices on the ground.",
  strands: "The same blades, lit like hair. A bright streak runs along each fiber.",
  shells: "Eight fur layers stacked off the ground. No blade mesh.",
  impostors: "A few big cards, each one a whole patch of grass.",
  fins: "Thin cards that turn to face you. Sky shows between them.",
  volume: "No meshes. The grass is a density the ray walks through.",
};

const SWATCH: Record<SpeciesId, string> = {
  lawn: "bg-lawn",
  meadow: "bg-meadow",
  prairie: "bg-prairie",
  wheat: "bg-wheat",
  savanna: "bg-savanna",
  reeds: "bg-reeds",
  tundra: "bg-tundra",
  tropical: "bg-tropical",
  dew: "bg-dew",
};

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 py-1">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted">{label}</span>
        <span className="text-fg tabular-nums">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function FieldChrome() {
  const field = useField();
  const [open, setOpen] = useState(true);
  const status = describe(field);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col">
      <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4">
        <div>
          <p className="font-display text-3xl leading-none tracking-tight text-fg">Sward</p>
          <p className="mt-1 text-sm text-muted tabular-nums">{status}</p>
        </div>
        <button
          type="button"
          className="pointer-events-auto min-h-11 rounded-full border border-line bg-surface/90 px-4 text-sm text-fg backdrop-blur-md"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Hide" : "Controls"}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 items-end justify-stretch p-4 md:justify-end">
        {open ? (
          <section className="field-sheet pointer-events-auto max-h-96 w-full overflow-y-auto rounded-2xl border border-line bg-surface/95 px-4 pt-4 backdrop-blur-md md:max-h-full md:w-80">
            <p className="mb-2 text-sm text-fg">Examples</p>
            <div className="flex flex-wrap gap-1">
              {STUDY_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={field.study === id}
                  className={
                    "min-h-11 rounded-lg px-2.5 text-sm " +
                    (field.study === id
                      ? "bg-accent text-bg"
                      : "bg-bg text-muted")
                  }
                  onClick={() => field.applyStudy(id)}
                >
                  {STUDY_LABEL[id]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">{STUDY_NOTE[field.study]}</p>

            <p className="mb-2 mt-4 text-sm text-fg">Shape</p>
            <div className="flex flex-wrap gap-1 rounded-xl bg-bg p-1">
            {REPS.map((rep) => (
              <button
                key={rep.id}
                type="button"
                aria-pressed={field.rep === rep.id}
                className={
                  "min-h-11 rounded-lg px-2.5 text-sm " +
                  (field.rep === rep.id ? "bg-surface text-fg" : "text-muted")
                }
                onClick={() => field.update({ rep: rep.id })}
              >
                {rep.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">{METHOD[field.rep]}</p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <ToolButton
              active={field.tool === "look"}
              label="Look"
              icon={<Eye className="size-4" aria-hidden />}
              onClick={() => field.update({ tool: "look" })}
            />
            <ToolButton
              active={field.tool === "bend"}
              label="Bend"
              icon={<Hand className="size-4" aria-hidden />}
              onClick={() => field.update({ tool: "bend" })}
            />
          </div>
          <p className="mt-2 text-sm text-muted">
            {field.tool === "look"
              ? "Drag to orbit. Tap the field for a gust. Pinch or scroll to move in."
              : "Drag across the grass. Blades lean away from your hand."}
          </p>

          <div className="mt-4 flex items-center gap-2 text-sm text-fg">
            <Wind className="size-4 text-accent" aria-hidden />
            Wind
          </div>
          <Slider
            label="Strength"
            min={0}
            max={1.4}
            step={0.01}
            value={field.windStrength}
            display={field.windStrength.toFixed(2)}
            onChange={(windStrength) => field.update({ windStrength })}
          />
          <Slider
            label="Direction"
            min={0}
            max={360}
            step={1}
            value={field.windDir}
            display={`${Math.round(field.windDir)}°`}
            onChange={(windDir) => field.update({ windDir })}
          />
          <Slider
            label="Gust"
            min={0}
            max={1}
            step={0.01}
            value={field.gust}
            display={field.gust.toFixed(2)}
            onChange={(gust) => field.update({ gust })}
          />
          <Slider
            label="Speed"
            min={0.15}
            max={2.4}
            step={0.01}
            value={field.windSpeed}
            display={field.windSpeed.toFixed(2)}
            onChange={(windSpeed) => field.update({ windSpeed })}
          />

          <div className="mt-3 flex items-center gap-2 text-sm text-fg">
            <SunMedium className="size-4 text-accent" aria-hidden />
            Light
          </div>
          <Slider
            label="Sun height"
            min={0}
            max={1}
            step={0.01}
            value={field.sunElev}
            display={sunLabel(field.sunElev)}
            onChange={(sunElev) => field.update({ sunElev })}
          />
          <Slider
            label="Sun heading"
            min={0}
            max={360}
            step={1}
            value={field.sunAzim}
            display={`${Math.round(field.sunAzim)}°`}
            onChange={(sunAzim) => field.update({ sunAzim })}
          />
          <Slider
            label="Intensity"
            min={0.2}
            max={1.6}
            step={0.01}
            value={field.sunIntensity}
            display={field.sunIntensity.toFixed(2)}
            onChange={(sunIntensity) => field.update({ sunIntensity })}
          />
          <Slider
            label="Translucency"
            min={0}
            max={1.2}
            step={0.01}
            value={field.translucency}
            display={field.translucency.toFixed(2)}
            onChange={(translucency) => field.update({ translucency })}
          />

          <div className="mt-3 text-sm text-fg">Blades</div>
          <Slider
            label="Height"
            min={0.45}
            max={1.8}
            step={0.01}
            value={field.bladeHeight}
            display={field.bladeHeight.toFixed(2)}
            onChange={(bladeHeight) => field.update({ bladeHeight })}
          />
          <Slider
            label="Density"
            min={0.35}
            max={1.4}
            step={0.01}
            value={field.density}
            display={field.density.toFixed(2)}
            onChange={(density) => field.update({ density })}
          />
          <p className="text-sm text-muted">
            Density rebuilds the field. Wind and light stay live.
          </p>

          <p className="mb-2 mt-4 text-sm text-fg">Type</p>
          <div className="grid grid-cols-3 gap-2">
            {SPECIES_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={field.species === id}
                className={
                  "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl border border-line text-xs " +
                  (field.species === id ? "ring-2 ring-accent text-fg" : "text-muted")
                }
                onClick={() => field.applySpecies(id)}
              >
                <span className={"size-3 rounded-full " + SWATCH[id]} />
                {SPECIES_LABEL[id]}
              </button>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line text-sm text-fg"
              onClick={() => requestCameraReset()}
            >
              <RotateCcw className="size-4" aria-hidden />
              View
            </button>
            <button
              type="button"
              className="min-h-11 flex-1 rounded-xl bg-accent text-sm text-bg"
              onClick={() => field.resetSettings()}
            >
              Reset field
            </button>
          </div>

          <details className="mt-4 mb-1 border-t border-line pt-3 text-sm text-muted">
            <summary className="cursor-pointer text-fg">How this field is built</summary>
            <ul className="mt-2 flex flex-col gap-2">
              <li>
                Optimal bends each blade on a cubic curve. Wind, gravity, and a spring
                move one guide per clump. Voronoi cells share a lean and a color.
                Some short blades fold into two. Blades grow out of the slope,
                along the hill normal, and only a cliff thins them. The knoll
                still shows rock. Looking down, blades lie open
                instead of turning edge-on. Far ones straighten into the fog.
                The patch follows the camera. Each example turns on that stage.
                Geometry shaders, WebGPU compute, and millions of blades do not run
                in the browser.
              </li>
              <li>
                Mid field: crossed alpha cards with normals pulled toward the sky, the
                GPU Gems tuft.
              </li>
              <li>
                Underfoot and far away: a grass texture. Texture mode adds parallax
                shells, the slice idea from Boulanger.
              </li>
              <li>
                Wind is a traveling gust plus tip flutter, closer to Terra than one sine
                wave. Tips light up when the sun is behind them.
              </li>
              <li>
                Strands keep the blade mesh and light it the way hair is lit: a streak
                along the fiber, darker at the edges.
              </li>
              <li>
                Shells stack eight fur slices off the ground. Fins are the silhouette
                cards from that same fur pipeline, turned toward the camera.
              </li>
              <li>
                Impostors are chunk cards. Far away, a patch reads as grass without a
                blade for every stem.
              </li>
              <li>
                Volume throws the meshes away and walks a ray through a grass density,
                the way a heightfield march walks terrain.
              </li>
            </ul>
            <ul className="mt-3 flex flex-col gap-1">
              <li>
                <a className="text-accent underline" href="https://github.com/CK42BB/procedural-grass-threejs" target="_blank" rel="noreferrer">
                  CK42BB, procedural grass
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/momentchan/r3f-procedural-grass" target="_blank" rel="noreferrer">
                  momentchan, FBM grass
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/MarvinSchwaibold/grass-shader" target="_blank" rel="noreferrer">
                  Schwaibold, ornamental grass
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/simondevyoutube/Quick_Grass" target="_blank" rel="noreferrer">
                  SimonDev, Tsushima grass
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/Youssef-Afella/UnityURP-InfiniteGrass" target="_blank" rel="noreferrer">
                  Afella, infinite URP grass
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/chenjd/Realistic-Real-Time-Grass-Rendering-With-Unity" target="_blank" rel="noreferrer">
                  chenjd, geometry-shader blades
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/vicvasper/Grass-Generator-V2-UE5.3" target="_blank" rel="noreferrer">
                  vasper, UE5 grass layers
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/LesleyLai/GLGrassRenderer" target="_blank" rel="noreferrer">
                  Lai, Euler Bezier grass
                </a>
                {" · "}
                <a className="text-accent underline" href="https://github.com/shineyruan/Vulkan-Grass-Rendering" target="_blank" rel="noreferrer">
                  Vulkan port
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass" target="_blank" rel="noreferrer">
                  Pelzer, GPU Gems ch. 7
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://www.researchgate.net/publication/278628125_Rendering_Grass_in_Real_Time_with_Dynamic_Light_Sources" target="_blank" rel="noreferrer">
                  Boulanger, dynamic grass light
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/" target="_blank" rel="noreferrer">
                  Jahrmann and Wimmer, via AMD GPUOpen
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://hhoppe.com/fur.pdf" target="_blank" rel="noreferrer">
                  Lengyel, Praun, Finkelstein, Hoppe, fur shells and fins
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://pixelantgames.com/blog/rendering-millions-of-grass-blades-using-ue-and-niagara/" target="_blank" rel="noreferrer">
                  PixelAnt, per-blade meshes
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://hexaquo.at/pages/grass-rendering-series-part-4-level-of-detail-tricks-for-infinite-plains-of-grass-in-godot/" target="_blank" rel="noreferrer">
                  hexaquo, grass impostors
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://iquilezles.org/articles/terrainmarching" target="_blank" rel="noreferrer">
                  Quilez, raymarching a heightfield
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/spacejack/terra" target="_blank" rel="noreferrer">
                  spacejack/terra
                </a>
              </li>
              <li>
                <a className="text-accent underline" href="https://github.com/toplevelai/grass-lab" target="_blank" rel="noreferrer">
                  grass-lab
                </a>
                {" · "}
                <a className="text-accent underline" href="https://grassworks.techredux.co/devlog/threejs-grass-from-single-blade-to-million-blade-field" target="_blank" rel="noreferrer">
                  Grassworks
                </a>
              </li>
            </ul>
          </details>
        </section>
        ) : null}
      </div>
    </div>
  );
}

function ToolButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm " +
        (active ? "border-accent text-fg" : "border-line text-muted")
      }
      onClick={onClick}
    >
      {icon}
      {label}
    </button>
  );
}

function sunLabel(elev: number) {
  if (elev < 0.16) return "Horizon";
  if (elev < 0.4) return "Low";
  if (elev < 0.72) return "High";
  return "Noon";
}

function describe(field: { error: string | null; ready: boolean; rep: RepMode; blades: number; tufts: number }) {
  if (field.error) return "This view needs WebGL";
  if (field.rep === "texture") return "Texture shells";
  if (field.rep === "shells") return "Fur shells";
  if (field.rep === "impostors") return "Impostor cards";
  if (field.rep === "fins") return "Silhouette fins";
  if (field.rep === "volume") return "Volume march";
  if (field.rep === "tufts" && field.tufts > 0) return `${field.tufts.toLocaleString("en-US")} tufts`;
  if (!field.ready || field.blades === 0) return "Growing the field";
  const count = field.blades.toLocaleString("en-US");
  if (field.rep === "strands") return `${count} strands`;
  return `${count} blades`;
}
