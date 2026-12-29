import { useEffect, useRef, useState } from "react";
import { HandLandmarker } from "@mediapipe/tasks-vision";

export default function CursorGestos({ botoes, onAlvoChange }) {
  const videoRef = useRef(null);
  const [camaraAtiva, setCamaraAtiva] = useState(false);
  const [cursor, setCursor] = useState({
    visivel: false,
    x: 0,
    y: 0,
    progresso: 0,
  });

  const stateRef = useRef({
    rodando: true,
    alvoAtual: "",
    inicioHover: 0,
    landmarker: null,
    animId: null,
  });

  useEffect(() => {
    let ativo = true;

    async function iniciar() {
      try {
        const vision = {
          wasmLoaderPath: "/wasm/vision_wasm_internal.js",
          wasmBinaryPath: "/wasm/vision_wasm_internal.wasm",
        };
        const modelUrl = "/hand_landmarker.task";

        let landmarker;
        try {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: "GPU" },
            runningMode: "VIDEO",
            numHands: 1,
          });
        } catch {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: "CPU" },
            runningMode: "VIDEO",
            numHands: 1,
          });
        }

        if (!ativo) {
          landmarker.close();
          return;
        }
        stateRef.current.landmarker = landmarker;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });

        if (!ativo) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCamaraAtiva(true);
        loop();
      } catch {
        // Continua a funcionar com rato se a camara falhar
      }
    }
    const loop = () => {
      const st = stateRef.current;
      if (!st.rodando || !ativo) return;

      const video = videoRef.current;
      if (st.landmarker && video && video.readyState >= 2) {
        const agora = performance.now();
        const res = st.landmarker.detectForVideo(video, agora);
        const maos = res.landmarks || [];

        if (maos.length > 0) {
          const indicador = maos.at(0).at(8);
          const x = (1 - indicador.x) * window.innerWidth;
          const y = indicador.y * window.innerHeight;

          let tocado = null;
          for (const b of botoes) {
            if (!b.ref.current) continue;
            const r = b.ref.current.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
              tocado = b;
              break;
            }
          }

          if (tocado) {
            if (st.alvoAtual !== tocado.id) {
              st.alvoAtual = tocado.id;
              st.inicioHover = agora;
              if (onAlvoChange) onAlvoChange(tocado.id);
            }
            const progresso = Math.min((agora - st.inicioHover) / 1500, 1);
            setCursor({ visivel: true, x, y, progresso });

            if (progresso >= 1) {
              st.rodando = false;
              if (videoRef.current?.srcObject) {
                videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
              }
              tocado.acao();
              return;
            }
          } else {
            if (st.alvoAtual !== "") {
              st.alvoAtual = "";
              if (onAlvoChange) onAlvoChange("");
            }
            setCursor({ visivel: true, x, y, progresso: 0 });
          }
        } else {
          if (st.alvoAtual !== "") {
            st.alvoAtual = "";
            if (onAlvoChange) onAlvoChange("");
          }
          setCursor((c) =>
            c.visivel ? { ...c, visivel: false, progresso: 0 } : c,
          );
        }
      }

      st.animId = requestAnimationFrame(loop);
    };

    const timerInicio = setTimeout(() => {
      if (ativo) iniciar();
    }, 500);

    return () => {
      ativo = false;
      clearTimeout(timerInicio);
      stateRef.current.rodando = false;
      if (stateRef.current.animId)
        cancelAnimationFrame(stateRef.current.animId);
      if (stateRef.current.landmarker) stateRef.current.landmarker.close();
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, [botoes, onAlvoChange]);

  return (
    <>
      <video
        ref={videoRef}
        className={`webcam-menu-fundo ${camaraAtiva ? "ativa" : ""}`}
        playsInline
        muted
      />
      {cursor.visivel && (
        <div
          className="cursor-gesto"
          style={{
            left: `${cursor.x}px`,
            top: `${cursor.y}px`,
            background: `conic-gradient(#facc15 ${cursor.progresso * 360}deg, rgba(56, 189, 248, 0.35) 0deg)`,
          }}
        >
          <div className="cursor-centro" />
        </div>
      )}
    </>
  );
}
