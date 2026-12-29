import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HandLandmarker } from "@mediapipe/tasks-vision";

export default function Inicio() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const btnJogarRef = useRef(null);
  const btnComoRef = useRef(null);
  const btnRecordesRef = useRef(null);

  const [camaraAtiva, setCamaraAtiva] = useState(false);
  const [cursor, setCursor] = useState({
    visivel: false,
    x: 0,
    y: 0,
    progresso: 0,
    alvo: "",
  });

  const estadoRef = useRef({
    rodando: true,
    alvoAtual: "",
    inicioHover: 0,
    landmarker: null,
    animId: null,
  });

  useEffect(() => {
    let ativo = true;

    async function iniciarGestosMenu() {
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
        estadoRef.current.landmarker = landmarker;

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
        detetarCursor();
      } catch {
        // Se o utilizador nao permitir camara no menu, continua a poder clicar com o rato
      }
    }

    const verificarColisaoBotao = (x, y) => {
      const opcoes = [
        { rota: "/jogar", el: btnJogarRef.current },
        { rota: "/como-jogar", el: btnComoRef.current },
        { rota: "/recordes", el: btnRecordesRef.current },
      ];

      for (const op of opcoes) {
        if (!op.el) continue;
        const rect = op.el.getBoundingClientRect();
        if (
          x >= rect.left &&
          x <= rect.right &&
          y >= rect.top &&
          y <= rect.bottom
        ) {
          return op.rota;
        }
      }
      return "";
    };
    const detetarCursor = () => {
      const st = estadoRef.current;
      if (!st.rodando || !ativo) return;

      const video = videoRef.current;
      if (st.landmarker && video && video.readyState >= 2) {
        const agora = performance.now();
        const res = st.landmarker.detectForVideo(video, agora);
        const maos = res.landmarks || [];

        if (maos.length > 0) {
          const mao = maos.at(0);
          // Ponta do dedo indicador (indice 8)
          const indicador = mao.at(8);
          const x = (1 - indicador.x) * window.innerWidth;
          const y = indicador.y * window.innerHeight;

          const rotaTocada = verificarColisaoBotao(x, y);

          if (rotaTocada) {
            if (st.alvoAtual !== rotaTocada) {
              st.alvoAtual = rotaTocada;
              st.inicioHover = agora;
            }
            const decorrido = agora - st.inicioHover;
            const progresso = Math.min(decorrido / 1500, 1); // 1.5 segundos para ativar

            setCursor({ visivel: true, x, y, progresso, alvo: rotaTocada });

            if (progresso >= 1) {
              st.rodando = false;
              navigate(rotaTocada);
              return;
            }
          } else {
            st.alvoAtual = "";
            st.inicioHover = 0;
            setCursor({ visivel: true, x, y, progresso: 0, alvo: "" });
          }
        } else {
          st.alvoAtual = "";
          setCursor((c) =>
            c.visivel ? { ...c, visivel: false, progresso: 0, alvo: "" } : c,
          );
        }
      }

      st.animId = requestAnimationFrame(detetarCursor);
    };

    const timerInicio = setTimeout(() => {
      if (ativo) iniciarGestosMenu();
    }, 500);

    return () => {
      ativo = false;
      clearTimeout(timerInicio);
      estadoRef.current.rodando = false;
      if (estadoRef.current.animId)
        cancelAnimationFrame(estadoRef.current.animId);
      if (estadoRef.current.landmarker) estadoRef.current.landmarker.close();
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, [navigate]);

  return (
    <div className="pagina-centro">
      {/* Video de fundo discreto para guiar o movimento da mao */}
      <video
        ref={videoRef}
        className={`webcam-menu-fundo ${camaraAtiva ? "ativa" : ""}`}
        playsInline
        muted
      />

      {/* Cursor controlado pelo dedo indicador */}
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

      <div className="cartao-menu" style={{ zIndex: 10 }}>
        <span className="emblema">
          {camaraAtiva
            ? "Aponta o dedo indicador para escolher"
            : "Edição Câmara IA"}
        </span>
        <h1>Bola de Soap Bubble</h1>
        <p>
          Rebenta as bolhas de sabão antes que caiam juntando as duas mãos em
          frente à câmara!
        </p>

        <div className="botoes-menu">
          <Link
            ref={btnJogarRef}
            to="/jogar"
            className={`btn-principal ${cursor.alvo === "/jogar" ? "btn-foco-gesto" : ""}`}
          >
            Jogar Agora
          </Link>
          <Link
            ref={btnComoRef}
            to="/como-jogar"
            className={`btn-secundario ${cursor.alvo === "/como-jogar" ? "btn-foco-gesto" : ""}`}
          >
            Como Jogar
          </Link>
          <Link
            ref={btnRecordesRef}
            to="/recordes"
            className={`btn-secundario ${cursor.alvo === "/recordes" ? "btn-foco-gesto" : ""}`}
          >
            Recordes
          </Link>
        </div>
      </div>
    </div>
  );
}
