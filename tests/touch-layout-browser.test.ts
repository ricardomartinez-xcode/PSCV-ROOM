import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const chrome = process.env.CHROME_BIN || "google-chrome";
const read = (file: string) => readFileSync(new URL("../app/" + file, import.meta.url), "utf8");

test("touch filters stack above the feed across phone and tablet viewport sizes", t => {
  try { execFileSync(chrome, ["--version"]); }
  catch (error) {
    if (process.env.GITHUB_ACTIONS) throw error;
    return t.skip("Set CHROME_BIN to run the layout regression");
  }
  const dir = mkdtempSync(join(tmpdir(), "room-layout-"));
  try {
    // A desktop headless browser has no touch pointer. Simulate only that media
    // feature, leaving width, orientation and aspect ratio to the layout engine.
    const styles = Array.from(read("layout.tsx").matchAll(/import "\.\/(.+?\.css)";/g),
      match => read(match[1])).join("\n").replace(/\(pointer:\s*coarse\)/g, "(min-width:0px)");
    const sizes = [[320,640],[390,844],[430,932],[708,1536],[820,1776],[768,1024],[1024,768],[1440,900],[1920,1080]];
    const fixture = `<main class="mobileApp pscvUnifiedWorkspace adminShell">
      <header class="topAppBar">Tareas</header><section class="screen" data-section="tasks">
        <header class="pscvSectionIntro"><button class="pscvSectionPrimary">Nueva actividad</button></header><div class="taskListWorkspace"><div class="listScreen">
          <div class="pscvTaskToolbar">
            <label class="pscvTaskMainSearch">Buscar actividad<input type="search"></label>
            <div class="pscvTaskQuickFilters"><button>Todas</button><button>Para hoy</button>
              <button>Próximos 7 días</button><button>Vencidas</button></div>
            <button class="pscvTaskAdvancedToggle">Filtros avanzados</button>
            <div class="adminListFilters taskListFilters pscvTaskAdvancedFields"><select></select></div>
          </div>
          <div class="taskResults"><div class="typeGroup"><div class="dataRow taskRow">Inicio de clases</div></div></div>
        </div></div>
        <div class="adminHub adminExperience"><div class="adminMobileNavigation">
          <select></select><details class="adminTouchModules"><summary>Explorar módulos</summary></details>
        </div><div class="adminExperienceLayout"><nav class="adminSidebar"></nav></div></div>
      <div class="materialsExplorer"><div class="libraryToolbar"><label class="librarySearchWrap"><input type="search"></label><button class="touchResourceFilters">Colección y orden</button><div class="libraryViewToggle"><button>+</button></div></div></div>
      <div style="height:2500px"></div></section><nav class="bottomNav"><button aria-current="page">Tareas</button></nav></main>`;
    const html = join(dir, "layout.html");
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><body><script>
      const results = [];
      for (const [w,h] of ${JSON.stringify(sizes)}) {
        const frame = document.createElement("iframe");
        frame.width=w; frame.height=h; document.body.append(frame);
        const doc=frame.contentDocument;
        doc.open(); doc.write(${JSON.stringify("<!doctype html><style>" + styles + "</style>" + fixture)}); doc.close();
        const el=s=>doc.querySelector(s), rect=s=>el(s).getBoundingClientRect();
        const visible=s=>el(s).getClientRects().length>0;
        const bg=s=>frame.contentWindow.getComputedStyle(el(s)).backgroundColor;
        const colors=[bg(".mobileApp"),bg(".pscvSectionPrimary"),bg(".bottomNav button")];
        const palette=colors[0]==="rgb(248, 250, 252)" && colors[1]==="rgb(37, 99, 235)" && (w>=1440 || colors[2]==="rgb(219, 234, 254)");
        const bar=rect(".pscvTaskToolbar"), feed=rect(".taskResults");
        const advanced=".pscvTaskAdvancedFields";
        const phone=w<h; const ok=w>=1440 ? doc.documentElement.scrollWidth<=w+1 : bar.width>0 && feed.width>=bar.width-2 && feed.top>=bar.bottom-1 &&
          !visible(advanced) && !visible(".adminSidebar") && !visible(".adminMobileNavigation select") &&
          visible(".adminTouchModules") && doc.documentElement.scrollWidth<=w+1;
        el(advanced).classList.add("isExpanded");
        const expanded=visible(advanced);
        const fits=rect(".pscvSectionPrimary").right<=w && el(".pscvTaskQuickFilters").scrollWidth<=el(".pscvTaskQuickFilters").clientWidth+1 &&
          rect(".librarySearchWrap").bottom<=rect(".touchResourceFilters").top+1;
        el(".screen").scrollTop=600;
        const anchored=el(".screen").scrollTop>0 && Math.abs(rect(".bottomNav").bottom-h)<=1 && rect(".screen").bottom<=rect(".bottomNav").top+1;
        doc.body.innerHTML = '<main class="roomEntry"><section class="entryPanel"><h1>Tu espacio académico</h1><a class="entryPrimary" href="/api/auth/login">Iniciar sesión</a></section><div class="entryArt"></div></main>';
        const login=rect(".entryPrimary");
        results.push(palette && login.left>=0 && login.right<=w && login.height>=44 && (!phone || (fits && anchored)) && ok && expanded ? w : [w,colors,bar.width,feed.width,feed.top,bar.bottom,doc.documentElement.scrollWidth]);
      }
      document.body.textContent=JSON.stringify(results);
    </script>`);
    const output = execFileSync(chrome, ["--headless", "--disable-gpu", "--disable-background-networking",
      "--user-data-dir=" + dir, "--dump-dom", pathToFileURL(html).href],
      {encoding:"utf8", timeout:30000, maxBuffer:3000000});
    assert.deepEqual(JSON.parse(output.match(/<body>(\[.*?\])<\/body>/)?.[1] ?? "[]"), sizes.map(([width])=>width));
  } finally {
    rmSync(dir, { recursive:true, force:true });
  }
});
