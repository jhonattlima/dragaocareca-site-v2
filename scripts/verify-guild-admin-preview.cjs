// Isolated integration verification: never point at a live database. Copies only into a restricted OS temp directory.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  http = require("node:http"),
  { spawn } = require("node:child_process"),
  { DatabaseSync } = require("node:sqlite");
(async () => {
  const args = process.argv.slice(2),
    option = (name) => {
      const at = args.indexOf(name);
      if (at < 0 || !args[at + 1] || !path.isAbsolute(args[at + 1]))
        throw new Error(
          "Usage: node scripts/verify-guild-admin-preview.cjs --api-dir /absolute/api --database /absolute/frozen-imported-copy.sqlite --files /absolute/imported-files",
        );
      return args[at + 1];
    };
  const apiRepo = option("--api-dir"),
    snapshot = option("--database"),
    files = option("--files"),
    siteRepo = path.resolve(__dirname, "..");
  if (
    !fs.statSync(snapshot).isFile() ||
    !fs.statSync(files).isDirectory() ||
    !fs.existsSync(apiRepo + "/dist/routes/guild-auth.routes.js") ||
    !fs.existsSync(siteRepo + "/dist/server/entry.mjs")
  )
    throw new Error(
      "Provide a frozen imported database, private files and built API/member app",
    );
  const previous = process.cwd(),
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "dc-guild-member-ssr-"));
  fs.chmodSync(directory, 0o700);
  let db, server, child;
  try {
    const original = snapshot;
    if (fs.existsSync(original + "-wal") && fs.statSync(original + "-wal").size)
      throw new Error("Rehearsal copy has active WAL");
    const target = path.join(directory, "target.sqlite");
    fs.copyFileSync(original, target);
    fs.chmodSync(target, 0o600);
    process.chdir(directory);
    Object.assign(process.env, {
      NODE_ENV: "development",
      AUTH_BYPASS: "false",
      DISABLE_BACKGROUND_WORKERS: "true",
      FEED_BASE_LINK: "https://fixture.invalid",
      FEED_AUDIO_BASE: "https://fixture.invalid",
      FEED_IMAGE_BASE: "https://fixture.invalid",
      FEED_TITLE: "Fixture",
      FEED_DESCRIPTION: "Fixture",
      FEED_SITE: "https://fixture.invalid",
      GUILD_STORAGE_ROOT: files,
      SQLITE_PATH: path.join(directory, "unused.sqlite"),
    });
    db = new DatabaseSync(target);
    require(apiRepo + "/dist/database/migrations/guild-auth").migrateGuildAuth(
      db,
    );
    require(
      apiRepo + "/dist/database/migrations/guild-uploads",
    ).migrateGuildUploads(db);
    require(
      apiRepo + "/dist/database/migrations/guild-quest-art",
    ).migrateGuildQuestArt(db);
    require(apiRepo + "/dist/database/migrations/guild-account-links").migrateGuildAccountLinks(db);
    require(apiRepo + "/dist/database/migrations/guild-tavern").migrateGuildTavern(db);
    require(apiRepo + "/dist/database/migrations/guild-consolidation").migrateGuildConsolidation(db);
    const settings = {
      allowedOrigins: ["http://127.0.0.1"],
      sessionSeconds: 3600,
      telegram: { clientId: "", clientSecret: "" },
      google: { clientId: "", clientSecret: "" },
    };
    const admin = db
      .prepare(
        "SELECT id FROM guild_members WHERE role='admin' AND status='active' ORDER BY id LIMIT 1",
      )
      .get();
    if (!admin) throw new Error("Missing imported admin fixture");
    const token = require(apiRepo + "/dist/guild/auth").issueGuildSession(
      db,
      admin.id,
      settings,
    ).token;
    const express = require(apiRepo + "/node_modules/express"),
      app = express();
    app.use(express.json());
    for (const [file, create, args] of [
      ["guild.routes", "createGuildRouter", []],
      ["guild-auth.routes", "createGuildAuthRouter", [settings]],
      ["guild-community.routes", "createGuildCommunityRouter", []],
      ["guild-catalog.routes", "createGuildCatalogRouter", []],
      ["guild-film-room.routes", "createGuildFilmRoomRouter", []],
      ["guild-birthdays.routes", "createGuildBirthdayRouter", []],
      ["guild-games.routes", "createGuildGamesRouter", [() => []]],
      ["guild-health.routes", "createGuildHealthRouter", []],
      ["guild-manual-quests.routes", "createGuildManualQuestRouter", []],
      ["guild-events.routes", "createGuildEventRouter", []],
      ["guild-tavern.routes", "createGuildTavernRouter", ["synthetic-tavern-secret-for-tests-only"]],
    ])
      app.use(
        "/v1/guild",
        require(apiRepo + "/dist/routes/" + file)[create](() => db, ...args),
      );
    const failures = [];
    app.use((req, res) => {
      failures.push(req.path.split("?")[0]);
      res.sendStatus(404);
    });
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const api = "http://127.0.0.1:" + server.address().port + "/v1/guild";
    const reserve = http.createServer();
    reserve.listen(0, "127.0.0.1");
    await new Promise((resolve) => reserve.once("listening", resolve));
    const port = reserve.address().port;
    await new Promise((resolve) => reserve.close(resolve));
    child = spawn(process.execPath, [siteRepo + "/dist/server/entry.mjs"], {
      cwd: siteRepo,
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        PORT: String(port),
        GUILD_API_BASE_URL: api,
        GUILD_PUBLIC_API_BASE_URL: "https://api.dragaocareca.com",
        PORTAL_ENABLED: "true",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let diagnostics = "";
    child.stderr.on("data", (chunk) => {
      diagnostics = (diagnostics + String(chunk)).slice(-3000);
    });
    child.stdout.on("data", (chunk) => {
      diagnostics = (diagnostics + String(chunk)).slice(-3000);
    });
    const base = "http://127.0.0.1:" + port;
    for (let n = 0; n < 60; n++) {
      try {
        const ready = await fetch(base + "/login", {
          redirect: "manual",
          headers: { "X-Forwarded-Proto": "https" },
        });
        if (ready.ok) break;
        diagnostics =
          "status=" +
          ready.status +
          " location=" +
          ready.headers.get("location") +
          " " +
          diagnostics.slice(-2000);
      } catch {}
      if (n === 59)
        throw new Error(
          "Member SSR startup failed; process=" +
            child.exitCode +
            " " +
            diagnostics,
        );
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    const firstFilm = db
        .prepare("SELECT id,slug FROM guild_films ORDER BY id LIMIT 1")
        .get(),
      memberSlug = db
        .prepare("SELECT slug FROM guild_members WHERE id=?")
        .get(admin.id).slug;
    const pages = [
      "/membros/jogos/palavra",
      "/membros/jogos/desafio",
      "/membros/top5",
      "/membros/aventureiros/" + memberSlug,
      "/membros/admin/membros",
      "/membros/admin/feitos",
      "/membros/admin/filmao",
      ...(firstFilm
        ? [
            "/membros/filmao/" + firstFilm.slug,
            "/membros/admin/filmao/" + firstFilm.id,
          ]
        : []),
      "/membros/conta",
      "/membros/ficha",
      "/membros/ficha/editar",
      "/membros/aventureiros",
      "/membros/medalhas",
      "/membros/feitos",
      "/membros/filmao",
      "/membros/aniversarios",
      "/membros/admin/gerenciadores",
      "/membros/admin",
      "/membros/admin/membros/" + admin.id,
    ];
    for (const page of pages) {
      const response = await fetch(base + page, {
        headers: {
          Cookie: "__Host-dc_guild_session=" + token,
          "X-Forwarded-Proto": "https",
        },
        redirect: "manual",
      });
      if (response.status !== 200)
        throw new Error(
          "Member SSR route failed " +
            page.replace(admin.id, ":id") +
            " status " +
            response.status,
        );
      const html = await response.text();
      if (!html.includes("<html")) throw new Error("Missing SSR document");
    }
    const profileForm = new FormData();
    profileForm.set("display_name", "Isolated migration verification");
    profileForm.set("character_name", "Migration fixture");
    profileForm.set("bio", "Changed only in disposable verification copy");
    profileForm.set("species", "Humano");
    profileForm.set("class_name", "Bardo");
    profileForm.set("alignment", "neutro");
    profileForm.set("emblem", "arcano");
    const saved = await fetch(base + "/api/portal/profile", {
      method: "POST",
      headers: {
        Cookie: "__Host-dc_guild_session=" + token,
        "X-Forwarded-Proto": "https",
        Origin: "https://127.0.0.1:" + port,
      },
      body: profileForm,
    });
    if (saved.status !== 200 || !(await saved.json()).ok)
      throw new Error("Root profile form did not save");
    if (
      db
        .prepare("SELECT display_name FROM guild_members WHERE id=?")
        .get(admin.id).display_name !== "Isolated migration verification"
    )
      throw new Error("Profile form did not reach canonical API");
    const entry = await fetch(base + "/api/entries", {
      method: "POST",
      headers: {
        Cookie: "__Host-dc_guild_session=" + token,
        "X-Forwarded-Proto": "https",
        Origin: "https://127.0.0.1:" + port,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Isolated test list",
        games: Array.from({ length: 5 }, (_, i) => ({
          id: "fixture-" + i,
          name: "Fixture game " + i,
          platforms: ["PC"],
          source: "custom",
        })),
      }),
    });
    if (entry.status !== 201) throw new Error("Root Top5 form did not save");
    db.prepare(
      "INSERT INTO guild_members(id,display_name,slug,role,status,attribute,abilities) VALUES('gamefixture00001','Game verification','game-verification','guilder','active',3,'[]')",
    ).run();
    const gameToken = require(apiRepo + "/dist/guild/auth").issueGuildSession(
      db,
      "gamefixture00001",
      settings,
    ).token;
    const started = await (
      await fetch(api + "/games/desafio", {
        headers: { Authorization: "Bearer " + gameToken },
      })
    ).json();
    const command = {
      day: started.day,
      expectedVersion: started.version,
      requestId: require("node:crypto").randomUUID(),
      move: { approach: "mental", ability: null },
    };
    const send = () =>
      fetch(base + "/api/games/desafio", {
        method: "POST",
        headers: {
          Cookie: "__Host-dc_guild_session=" + gameToken,
          "X-Forwarded-Proto": "https",
          Origin: "https://127.0.0.1:" + port,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(command),
      });
    const rolled = await send();
    if (rolled.status !== 200)
      throw new Error("Root game move did not reach API");
    const result = await rolled.json();
    const retried = await send();
    if (
      retried.status !== 200 ||
      JSON.stringify(await retried.json()) !== JSON.stringify(result)
    )
      throw new Error("Root game retry changed the result");
    if (
      db
        .prepare(
          "SELECT count(*) n FROM guild_xp_ledger WHERE member_id='gamefixture00001'",
        )
        .get().n !== 1
    )
      throw new Error("Game retry paid twice");
    const management = async (action, payload, session = token) => {
      const response = await fetch(base + "/api/management/" + action, {
        method: payload ? "POST" : "GET",
        headers: {
          Cookie: "__Host-dc_guild_session=" + session,
          "X-Forwarded-Proto": "https",
          Origin: "https://127.0.0.1:" + port,
          ...(payload ? { "Content-Type": "application/json" } : {}),
        },
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
      if (!response.ok)
        throw new Error(
          "Root management " +
            action +
            " failed " +
            response.status +
            " " +
            (await response.text()),
        );
      return response.json();
    };
    const quest = await management("save-quest", {
      title: "Synthetic integration quest",
      description: "Only in disposable snapshot",
      proof: "text",
      audience: "all",
      repeat: "once",
      interval_hours: 24,
      xp: 7,
      published: true,
      starts_at: "",
      ends_at: "",
    });
    const submission = await management(
      "submit",
      { quest: quest.id, text: "Synthetic proof" },
      gameToken,
    );
    if (submission.xp !== 7) throw new Error("Manual quest XP mismatch");
    const board = await management("quests", null, gameToken);
    if (!board.submissions.some((row) => row.id === submission.id))
      throw new Error("Quest board omitted own submission");
    await management("revoke", {
      id: submission.id,
      reason: "Synthetic verification cleanup",
    });
    const overview = await management("admin");
    if (!overview.submissions.find((row) => row.id === submission.id)?.revoked)
      throw new Error("Management overview lost revocation");
    await management("stats");
    for(const expected of [1,0]){
      const response=await fetch(base+'/api/taverna/bebeholder',{method:'POST',headers:{Cookie:'__Host-dc_guild_session='+gameToken,'X-Forwarded-Proto':'https',Origin:'https://127.0.0.1:'+port}});
      if(!response.ok||(await response.json()).xp!==expected)throw new Error('Taverna daily reward did not remain once-only');
    }
    if (failures.length)
      throw new Error(
        "Unported API requests: " + [...new Set(failures)].join(","),
      );
    console.log(
      JSON.stringify({
        syntheticSession: true,
        snapshotCopy: true,
        memberPages: pages.length,
        mutationJourneys: 9,
        unportedRequests: 0,
        productionUntouched: true,
      }),
    );
  } finally {
    if (child && child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("exit", resolve));
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    if (db) db.close();
    process.chdir(previous);
    fs.rmSync(directory, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
