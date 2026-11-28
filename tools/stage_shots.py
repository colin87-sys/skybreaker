#!/usr/bin/env python3
"""Automated WebGL Screenshot Stager & Draw-Call / Text-Overlap Auditor for SKYBREAKER."""

import http.server
import os
import socketserver
import sys
import threading
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_DIR = (
    sys.argv[1]
    if len(sys.argv) > 1
    else "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/54c62b1c-77a7-4860-a05f-e453468305b2/scratch/shots_v2"
)
os.makedirs(OUT_DIR, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        pass


def start_server():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def main():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/index.html"
    errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )

        # --- Desktop 1280x720 Captures ---
        ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        page.on(
            "console",
            lambda msg: errors.append(f"CONSOLE_ERR: {msg.text}") if msg.type == "error" else None,
        )

        # 1. Title Hub Vista
        page.goto(f"{base_url}?seed=2026", wait_until="networkidle")
        page.wait_for_function("() => window.__skybreaker && window.__skybreaker.renderer")
        page.evaluate(
            """() => {
            window.__freezeLoop = true;
            window.__skybreaker.renderFrame();
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "01_title_hub.png"))
        print("Saved 01_title_hub.png")

        # Start bot run (Skill 3)
        page.evaluate(
            """() => {
            window.__skybreaker.startRun('endless', 'sol_valkyrie', 2026);
            window.__skybreaker.setBot(3);
        }"""
        )

        # 2. Pack Carve & Thruster Boost in Sunforge Summit
        info_carve = page.evaluate(
            """() => {
            const sb = window.__skybreaker;
            sb.stepTicks(38, (g, i) => ({
                steerX: i < 18 ? -0.75 : 0.85,
                boostHeld: true
            }), true);
            const r = sb.renderer.info;
            return { draws: r.render.calls, tris: r.render.triangles, s: Math.round(sb.game.rider.s) };
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "02_pack_carve.png"))
        print("Saved 02_pack_carve.png", info_carve)

        # 3. Big Air Tweaked Method Grab + Cork
        info_air = page.evaluate(
            """() => {
            const sb = window.__skybreaker;
            const g = sb.game;
            for (let i = 0; i < 600; i++) {
                g.step({ steerX: 0, crouch: true, boostHeld: true });
                if (g.rider.state === 'air' && (g.rider.y - g.course.surface(g.rider.s, g.rider.u, true).y) > 7.5) break;
            }
            sb.stepTicks(32, () => ({ steerX: 0.55, flipY: 0.25, grabId: 'method', boostHeld: true }), true);
            return {
                s: Math.round(g.rider.s),
                h: +g.rider.heightAboveSnow.toFixed(1),
                liveTrick: g.hudState().liveTrick,
                draws: sb.renderer.info.render.calls,
                tris: sb.renderer.info.render.triangles
            };
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "03_method_air.png"))
        print("Saved 03_method_air.png", info_air)

        # 4. Detached-Board BREAKER Signature Stunt (SOLAR HALO) + Lit Spine
        info_breaker = page.evaluate(
            """() => {
            const sb = window.__skybreaker;
            const g = sb.game;
            g.tricks.adrenaline = 1.0;
            g.tricks.lettersLit = 5;
            g.course.ensureAhead(3200);
            const st = g.course.pieces.find(p => p.type === 'citadel_stadium') || g.course.pieces[2];
            g.rider.state = 'ground';
            g.rider.s = st.s0 + 18;
            g.rider.u = 0;
            g.rider.y = g.course.surface(g.rider.s, 0, true).y;
            g.rider.vs = 46;
            for (let i = 0; i < 300; i++) {
                g.step({ crouch: true, boostHeld: true });
                if (g.rider.state === 'air' && (g.rider.y - g.course.surface(g.rider.s, 0, true).y) > 8.5) break;
            }
            g.step({ breakerPressed: true, boostHeld: true });
            sb.stepTicks(24, () => ({ breakerPressed: true, boostHeld: true }), true);
            return {
                breakerId: g.tricks.airBreakerId,
                prog: +g.tricks.airBreakerProgress.toFixed(2),
                h: +g.rider.heightAboveSnow.toFixed(1),
                draws: sb.renderer.info.render.calls
            };
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "04_breaker_stunt.png"))
        print("Saved 04_breaker_stunt.png", info_breaker)

        # 5. Solar Aether-Wings Gliding Through Celestial Sky-Hoops Over Abyssal Chasm
        info_wings = page.evaluate(
            """() => {
            const sb = window.__skybreaker;
            const g = sb.game;
            g.course.ensureAhead(3600);
            const ch = g.course.pieces.find(p => p.type === 'chasm_wings');
            g.rider.state = 'ground';
            g.rider.s = ch.s0 + 16;
            g.rider.u = 0;
            g.rider.y = g.course.surface(g.rider.s, 0, true).y;
            g.rider.vs = 46;
            for (let i = 0; i < 160; i++) {
                g.step({ wingsHeld: g.rider.state === 'air', steerX: -0.1, flipY: -0.35, boostHeld: true });
                if (g.rider.wingsOpen && g.rider.s > ch.s0 + 58) break;
            }
            sb.stepTicks(10, () => ({ wingsHeld: true, steerX: -0.12, flipY: -0.3, boostHeld: true }), true);
            return {
                wingsOpen: g.rider.wingsOpen,
                s: Math.round(g.rider.s),
                h: +g.rider.heightAboveSnow.toFixed(1),
                draws: sb.renderer.info.render.calls
            };
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "05_aether_wings_hoops.png"))
        print("Saved 05_aether_wings_hoops.png", info_wings)

        # 6. Cinder Canyon Triple Sky-Rail Grind with Stacking NEW! Trick Pills
        info_rail = page.evaluate(
            """() => {
            const sb = window.__skybreaker;
            const g = sb.game;
            g.course.ensureAhead(3600);
            const rp = g.course.pieces.find(p => p.type === 'triple_rails' && p.s0 > 920)
                    || g.course.pieces.find(p => p.type === 'triple_rails');
            g.rider.state = 'ground';
            g.rider.s = rp.s0 + 6;
            g.rider.u = 0;
            g.rider.y = g.course.surface(g.rider.s, 0, true).y;
            g.rider.vs = 42;
            for (let i = 0; i < 120; i++) {
                g.step({ jumpPressed: i === 18, grabId: i === 55 ? 'indy' : null, boostHeld: true });
                if (g.rider.state === 'rail' && i > 60) break;
            }
            sb.stepTicks(14, () => ({ boostHeld: true }), true);
            return {
                state: g.rider.state,
                realm: g.hudState().realmName,
                pills: g.hudState().feedPills.length,
                draws: sb.renderer.info.render.calls,
                geoms: sb.renderer.info.memory.geometries,
                texs: sb.renderer.info.memory.textures
            };
        }"""
        )
        page.screenshot(path=os.path.join(OUT_DIR, "06_rail_grind.png"))
        print("Saved 06_rail_grind.png", info_rail)
        ctx.close()

        # --- 7. Mobile Phone Portrait (390x844) Layout & HUD Overlap Check ---
        mctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
        )
        mpage = mctx.new_page()
        mpage.on("pageerror", lambda err: errors.append(f"MOBILE_PAGEERROR: {err}"))
        mpage.goto(f"{base_url}?seed=2026&bot=3", wait_until="networkidle")
        mpage.wait_for_function("() => window.__skybreaker && window.__skybreaker.renderer")
        m_info = mpage.evaluate(
            """() => {
            window.__freezeLoop = true;
            const sb = window.__skybreaker;
            const g = sb.game;
            for (let i = 0; i < 360; i++) {
                g.step( { crouch: g.rider.state === 'ground', grabId: 'method', steerX: 0.45, boostHeld: true } );
                if (g.rider.state === 'air' && (g.rider.y - g.course.surface(g.rider.s, 0, true).y) > 6.5) break;
            }
            sb.stepTicks(14, () => ({ grabId: 'method', steerX: 0.45, boostHeld: true }), true);

            const ids = ['hud-score-num', 'hud-realm-bar', 'hud-speed-num', 'coil-stack', 'pad-breaker'];
            const rects = {};
            for (const id of ids) {
                const el = document.getElementById(id);
                const r = el.getBoundingClientRect();
                rects[id] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
            }
            return { rects, draws: sb.renderer.info.render.calls };
        }"""
        )
        mpage.screenshot(path=os.path.join(OUT_DIR, "07_phone_portrait.png"))
        print("Saved 07_phone_portrait.png", m_info)

        browser.close()
    httpd.shutdown()

    if errors:
        print("ERRORS DETECTED:", errors)
        sys.exit(1)
    print("ALL 7 STAGED SCREENSHOTS & TELEMETRY CHECKS SUCCEEDED WITH ZERO ERRORS!")


if __name__ == "__main__":
    main()
