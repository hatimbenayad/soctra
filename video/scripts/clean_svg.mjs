import fs from "node:fs";
import path from "node:path";
import { optimize } from "svgo";

const MAX_BYTES = 204800; // ~200 KB

/**
 * Strip dangerous constructs before SVGO runs:
 * <script>, <foreignObject>, inline on* handlers, and external URLs in href/xlink:href/src.
 */
export function stripUnsafeSvg(raw) {
  let s = raw;
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<script\b[^>]*\/>/gi, "");
  s = s.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "");
  s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(
    /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"(?:https?:|javascript:|data:text\/html)[^"]*"|'(?:https?:|javascript:|data:text\/html)[^']*')/gi,
    ""
  );
  return s;
}

export function cleanSvgString(rawSvg, { maxBytes = MAX_BYTES } = {}) {
  const sanitized = stripUnsafeSvg(rawSvg);
  const result = optimize(sanitized, {
    multipass: true,
    plugins: [
      {
        name: "preset-default",
        params: {
          overrides: {
            mergePaths: false,
            convertColors: { shorthex: false },
            cleanupIds: { minify: false },
          },
        },
      },
      {
        name: "convertShapeToPath",
        params: { convertArcs: true },
      },
      "convertTransform",
      "removeScripts",
      {
        name: "removeAttrs",
        params: {
          attrs: "on.*",
        },
      },
    ],
  });

  const data = result.data;
  const byteSize = Buffer.byteLength(data, "utf8");
  if (byteSize > maxBytes) {
    return { ok: false, error: `Cleaned SVG is ${byteSize} bytes (exceeds ${maxBytes} byte limit)`, bytes: byteSize };
  }
  return { ok: true, svg: data, bytes: byteSize };
}

function runCli() {
  const args = process.argv.slice(2);
  if (args[0] === "--batch" && args[1]) {
    const jobs = JSON.parse(fs.readFileSync(args[1], "utf8"));
    const results = [];
    for (const job of jobs) {
      try {
        const raw = job.rawSvg ?? fs.readFileSync(job.inputPath, "utf8");
        const out = cleanSvgString(raw, { maxBytes: job.maxBytes ?? MAX_BYTES });
        if (out.ok && job.outputPath) {
          fs.mkdirSync(path.dirname(job.outputPath), { recursive: true });
          fs.writeFileSync(job.outputPath, out.svg, "utf8");
        }
        results.push({ id: job.id, ...out });
      } catch (err) {
        results.push({ id: job.id, ok: false, error: String(err) });
      }
    }
    process.stdout.write(JSON.stringify(results));
    return;
  }

  if (args[0] === "--iconify" && args[1] && args[2] && args[3]) {
    // args: --iconify <iconify_json_path> <out_dir> <icons_json_path>
    const iconSet = JSON.parse(fs.readFileSync(args[1], "utf8"));
    const outDir = args[2];
    const requested = JSON.parse(fs.readFileSync(args[3], "utf8"));
    fs.mkdirSync(outDir, { recursive: true });
    const defaultW = iconSet.width ?? 24;
    const defaultH = iconSet.height ?? 24;
    const results = [];

    for (const item of requested) {
      const iconName = typeof item === "string" ? item : item.name;
      const outName = (typeof item === "string" ? item : item.outName) ?? `${iconName}.svg`;
      const def = iconSet.icons?.[iconName];
      if (!def) {
        results.push({ name: iconName, ok: false, error: "Icon not found in set" });
        continue;
      }
      const w = def.width ?? defaultW;
      const h = def.height ?? defaultH;
      const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${def.body}</svg>`;
      const out = cleanSvgString(raw);
      if (out.ok) {
        const outPath = path.join(outDir, outName);
        fs.writeFileSync(outPath, out.svg, "utf8");
        results.push({ name: iconName, outName, ok: true, bytes: out.bytes });
      } else {
        results.push({ name: iconName, ok: false, error: out.error });
      }
    }
    process.stdout.write(JSON.stringify(results));
    return;
  }

  console.error("Usage: clean_svg.mjs --batch <jobs.json> | --iconify <icons.json> <outDir> <list.json>");
  process.exit(1);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isDirect) {
  runCli();
}
