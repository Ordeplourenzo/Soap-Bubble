import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HandLandmarker, FaceDetector } from "@mediapipe/tasks-vision";
import { useVento } from "../hooks/useVento";

function tocarSomPop(audioCtx) {
  if (!audioCtx) return;
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    const now = audioCtx.currentTime;
    osc.frequency.setValueAtTime(380 + Math.random() * 180, now);
    osc.frequency.exponentialRampToValueAtTime(950, now + 0.08);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {}
}

function guardarRecorde(pontosFinais) {
  if (pontosFinais <= 0) return;
  try {
    const atuais = JSON.parse(
      localStorage.getItem("soap_bubble_recordes") || "[]",
    );
    const data = new Date().toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    const atualizados = [...atuais, { pontos: pontosFinais, data }]
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, 5);
    localStorage.setItem("soap_bubble_recordes", JSON.stringify(atualizados));
  } catch {}
}

export default function Jogo() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const btnComecarRef = useRef(null);
  const btnVoltarRef = useRef(null);
  const vento = useVento();

  const [estado, setEstado] = useState("carregando");
  const [erroMsg, setErroMsg] = useState("");
  const [pontos, setPontos] = useState(0);
  const [tempoRestante, setTempoRestante] = useState(300);
  const [cursor, setCursor] = useState({
    visivel: false,
    x: 0,
    y: 0,
    progresso: 0,
    alvo: "",
  });

  const jogoRef = useRef({
    modo: "carregando",
    bolhas: [],
    particulas: [],
    ultimoSpawn: 0,
    palmaAte: 0,
    ultimoPontoPalma: null,
    pontosAtuais: 0,
    alvoAtual: "",
    inicioHover: 0,
    handLandmarker: null,
    faceDetector: null,
    audioCtx: null,
    animId: null,
    ultimoSpawnDourada: 0,
  });

  const atualizarModo = (novoEstado) => {
    jogoRef.current.modo = novoEstado;
    setEstado(novoEstado);
  };
  const iniciarPartida = () => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!jogoRef.current.audioCtx && AudioContext) {
      jogoRef.current.audioCtx = new AudioContext();
    }

    const agora = performance.now();
    jogoRef.current.ultimoSpawn = agora;
    jogoRef.current.ultimoSpawnDourada = agora;
    jogoRef.current.pontosAtuais = 0;
    jogoRef.current.palmaAte = 0;
    jogoRef.current.alvoAtual = "";
    setCursor({ visivel: false, x: 0, y: 0, progresso: 0, alvo: "" });
    setPontos(0);
    setTempoRestante(300);
    atualizarModo("jogando");
  };

  useEffect(() => {
    if (estado !== "jogando") return;
    const intervalo = setInterval(() => {
      setTempoRestante((t) => {
        if (t <= 1) {
          clearInterval(intervalo);
          guardarRecorde(jogoRef.current.pontosAtuais);
          atualizarModo("fim");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(intervalo);
  }, [estado]);

  const criarBolha = (largura, dourada = false) => {
    const raio = dourada ? 42 : 30 + Math.random() * 28;
    return {
      x: raio + Math.random() * (largura - raio * 2),
      y: -raio - 10,
      raio,
      velY: dourada ? 1.8 : 1.1 + Math.random() * 1.4,
      faseOscilacao: Math.random() * Math.PI * 2,
      velOscilacao: 0.02 + Math.random() * 0.03,
      matiz: dourada ? 45 : Math.floor(Math.random() * 360),
      dourada,
      pontos: dourada ? 50 : 10,
    };
  };

  const criarParticulas = (x, y, matiz) => {
    for (let i = 0; i < 14; i++) {
      const angulo = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const velocidade = 2 + Math.random() * 4.5;
      jogoRef.current.particulas.push({
        x,
        y,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        raio: 2 + Math.random() * 3.5,
        vida: 1.0,
        matiz: (matiz + i * 20) % 360,
      });
    }
  };

  const desenharBolhaSabao = (ctx, b) => {
    ctx.save();
    ctx.translate(b.x, b.y);
    const grad = ctx.createRadialGradient(
      -b.raio * 0.3,
      -b.raio * 0.3,
      b.raio * 0.1,
      0,
      0,
      b.raio,
    );

    if (b.dourada) {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      grad.addColorStop(0.45, "rgba(253, 224, 71, 0.65)");
      grad.addColorStop(0.85, "rgba(245, 158, 11, 0.85)");
      grad.addColorStop(1, "rgba(217, 119, 6, 0.95)");
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 22;
    } else {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.35)");
      grad.addColorStop(0.55, `hsla(${b.matiz}, 85%, 70%, 0.12)`);
      grad.addColorStop(0.85, `hsla(${(b.matiz + 120) % 360}, 90%, 65%, 0.35)`);
      grad.addColorStop(1, `hsla(${(b.matiz + 240) % 360}, 95%, 75%, 0.75)`);
    }

    ctx.beginPath();
    ctx.arc(0, 0, b.raio, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = b.dourada ? 3 : 1.8;
    ctx.strokeStyle = b.dourada ? "#fef08a" : "rgba(255, 255, 255, 0.65)";
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.ellipse(
      -b.raio * 0.38,
      -b.raio * 0.38,
      b.raio * 0.24,
      b.raio * 0.12,
      -Math.PI / 4,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fill();

    if (b.dourada) {
      ctx.fillStyle = "#78350f";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+50", 0, 2);
    }

    ctx.restore();
  };

  useEffect(() => {
    let ativo = true;

    const verificarBotao = (x, y) => {
      const lista = [
        { id: "comecar", el: btnComecarRef.current },
        { id: "voltar", el: btnVoltarRef.current },
      ];
      for (const item of lista) {
        if (!item.el) continue;
        const r = item.el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
          return item.id;
      }
      return "";
    };

    const loopPrincipal = () => {
      if (!ativo) return;
      const state = jogoRef.current;
      const ventoRef = useRef(vento);
      useEffect(() => {
        ventoRef.current = vento;
      }, [vento]);
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && state.handLandmarker && video.readyState >= 2) {
        const ctx = canvas.getContext("2d");
        if (video.videoWidth && canvas.width !== video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const largura = canvas.width;
        const altura = canvas.height;
        const agora = performance.now();
        ctx.clearRect(0, 0, largura, altura);

        ctx.save();
        ctx.translate(largura, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, largura, altura);
        ctx.restore();

        const resultados = state.handLandmarker.detectForVideo(video, agora);
        const maos = resultados.landmarks || [];

        if (state.modo === "pronto" || state.modo === "fim") {
          if (maos.length > 0) {
            const indicador = maos.at(0).at(8);
            const x = (1 - indicador.x) * window.innerWidth;
            const y = indicador.y * window.innerHeight;
            const tocado = verificarBotao(x, y);

            if (tocado) {
              if (state.alvoAtual !== tocado) {
                state.alvoAtual = tocado;
                state.inicioHover = agora;
              }
              const progresso = Math.min((agora - state.inicioHover) / 1500, 1);
              setCursor({ visivel: true, x, y, progresso, alvo: tocado });

              if (progresso >= 1) {
                state.alvoAtual = "";
                if (tocado === "comecar") {
                  iniciarPartida();
                } else if (tocado === "voltar") {
                  ativo = false;
                  navigate("/");
                  return;
                }
              }
            } else {
              state.alvoAtual = "";
              setCursor({ visivel: true, x, y, progresso: 0, alvo: "" });
            }
          } else {
            state.alvoAtual = "";
            setCursor((c) =>
              c.visivel ? { ...c, visivel: false, progresso: 0, alvo: "" } : c,
            );
          }
        }

        if (state.modo === "jogando") {
          const base = Math.min(largura, altura);
          const limitePalma = largura < altura ? base * 0.28 : largura * 0.16;
          const raioImpacto = largura < altura ? base * 0.14 : 75;
          let pontoPalma = null;
          const centrosMaos = [];

          for (const mao of maos) {
            const pulso = mao.at(0);
            const centro = mao.at(9);
            const cx = (1 - (pulso.x + centro.x) / 2) * largura;
            const cy = ((pulso.y + centro.y) / 2) * altura;
            centrosMaos.push({ x: cx, y: cy });

            ctx.beginPath();
            ctx.arc(cx, cy, 22, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
            ctx.lineWidth = 3;
            ctx.stroke();
          }

          if (centrosMaos.length === 2) {
            const mao1 = centrosMaos.at(0);
            const mao2 = centrosMaos.at(1);
            const distanciaMaos = Math.hypot(mao1.x - mao2.x, mao1.y - mao2.y);

            ctx.beginPath();
            ctx.moveTo(mao1.x, mao1.y);
            ctx.lineTo(mao2.x, mao2.y);
            ctx.strokeStyle =
              distanciaMaos < limitePalma
                ? "#facc15"
                : "rgba(255, 255, 255, 0.25)";
            ctx.lineWidth = distanciaMaos < limitePalma ? 5 : 2;
            ctx.stroke();

            if (distanciaMaos < limitePalma) {
              state.palmaAte = agora + 320;
              state.ultimoPontoPalma = {
                x: (mao1.x + mao2.x) / 2,
                y: (mao1.y + mao2.y) / 2,
              };
            }
          }

          if (agora < state.palmaAte && state.ultimoPontoPalma) {
            pontoPalma = state.ultimoPontoPalma;
            ctx.beginPath();
            ctx.arc(pontoPalma.x, pontoPalma.y, raioImpacto, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
            ctx.fill();
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#facc15";
            ctx.stroke();
          }

          if (agora - state.ultimoSpawn > 1500) {
            state.bolhas.push(criarBolha(largura));
            state.ultimoSpawn = agora;
          }
          // Bolha dourada a cada 30 segundos (30000 ms) enquanto a partida decorre (ate 5 min)
          if (agora - state.ultimoSpawnDourada >= 30000) {
            state.bolhas.push(criarBolha(largura, true));
            state.ultimoSpawnDourada = agora;
          }

          let pontoCabeca = null;
          if (state.faceDetector) {
            try {
              const resRosto = state.faceDetector.detectForVideo(video, agora);
              const detecoes = resRosto.detections || [];
              if (detecoes.length > 0) {
                const box = detecoes.at(0).boundingBox;
                const hx = largura - (box.originX + box.width / 2);
                const hy = box.originY + box.height * 0.12;
                const raioCabeca = Math.max(box.width * 0.24, 24);
                pontoCabeca = { x: hx, y: hy, raio: raioCabeca };

                ctx.beginPath();
                ctx.arc(hx, hy, raioCabeca, 0, Math.PI * 2);
                ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
                ctx.lineWidth = 3;
                ctx.setLineDash([8, 6]);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            } catch {
              // Se falhar num frame, nao interrompe a queda das bolhas
            }
          }

          let pontosGanhos = 0;
          state.bolhas = state.bolhas.filter((b) => {
            b.y += b.velY;
            b.faseOscilacao += b.velOscilacao;
            const empurraoVento = ventoRef.current?.empurraoX || 0;
            b.x += Math.sin(b.faseOscilacao) * 1.1 + empurraoVento;

            // Se o vento empurrar a bolha para fora da margem lateral, ela entra pelo lado oposto
            if (b.x - b.raio > largura) b.x = -b.raio;
            if (b.x + b.raio < 0) b.x = largura + b.raio;
            b.matiz = (b.matiz + 0.6) % 360;

            const rebentouDourada =
              b.dourada &&
              pontoCabeca &&
              Math.hypot(pontoCabeca.x - b.x, pontoCabeca.y - b.y) <
                b.raio + pontoCabeca.raio;

            const rebentouNormal =
              !b.dourada &&
              pontoPalma &&
              Math.hypot(pontoPalma.x - b.x, pontoPalma.y - b.y) <
                b.raio + raioImpacto;

            if (rebentouDourada || rebentouNormal) {
              pontosGanhos += b.pontos;
              criarParticulas(b.x, b.y, b.dourada ? 45 : b.matiz);
              tocarSomPop(state.audioCtx);
              return false;
            }

            desenharBolhaSabao(ctx, b);
            return b.y - b.raio < altura + 20;
          });

          if (pontosGanhos > 0) {
            state.pontosAtuais += pontosGanhos;
            setPontos(state.pontosAtuais);
          }

          state.particulas = state.particulas.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.12;
            p.vida -= 0.035;
            if (p.vida <= 0) return false;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.raio, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${p.matiz}, 90%, 75%, ${p.vida})`;
            ctx.fill();
            return true;
          });
        }
      }

      jogoRef.current.animId = requestAnimationFrame(loopPrincipal);
    };
    async function prepararTudo() {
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
            numHands: 2,
          });
        } catch {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: "CPU" },
            runningMode: "VIDEO",
            numHands: 2,
          });
        }

        if (!ativo) {
          landmarker.close();
          return;
        }

        jogoRef.current.handLandmarker = landmarker;
        const faceModelUrl = "/blaze_face_short_range.tflite";
        let faceDetector;
        try {
          faceDetector = await FaceDetector.createFromOptions(vision, {
            baseOptions: { modelAssetPath: faceModelUrl, delegate: "GPU" },
            runningMode: "VIDEO",
          });
        } catch {
          faceDetector = await FaceDetector.createFromOptions(vision, {
            baseOptions: { modelAssetPath: faceModelUrl, delegate: "CPU" },
            runningMode: "VIDEO",
          });
        }

        if (!ativo) {
          faceDetector.close();
          return;
        }
        jogoRef.current.faceDetector = faceDetector;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
          },
          audio: false,
        });

        if (!ativo) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        atualizarModo("pronto");
        loopPrincipal();
      } catch (err) {
        if (ativo) {
          setErroMsg(
            "Erro ao iniciar câmara: " + (err?.message || String(err)),
          );
          atualizarModo("erro");
        }
      }
    }

    prepararTudo();

    return () => {
      ativo = false;
      if (jogoRef.current.animId) cancelAnimationFrame(jogoRef.current.animId);
      if (jogoRef.current.handLandmarker)
        jogoRef.current.handLandmarker.close();
      if (jogoRef.current.faceDetector) jogoRef.current.faceDetector.close();
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, [navigate]);

  return (
    <div className="jogo-wrapper">
      <div className="palco">
        <video ref={videoRef} className="webcam-espelhada" playsInline muted />
        <canvas ref={canvasRef} className="camada-jogo" />

        {cursor.visivel && estado !== "jogando" && (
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

        {estado === "jogando" && (
          <div className="hud">
            <Link to="/" className="btn-sair">
              Sair
            </Link>
            <span className="tempo">
              Vento: {vento.velocidade.toFixed(1)} km/h{" "}
              {vento.empurraoX >= 0 ? "→" : "←"}
            </span>
            <span className="tempo">
              Tempo: {String(Math.floor(tempoRestante / 60)).padStart(2, "0")}:
              {String(tempoRestante % 60).padStart(2, "0")}
            </span>

            <span className="placar">Pontos: {pontos}</span>
          </div>
        )}

        {estado !== "jogando" && (
          <div className="overlay">
            <div className="cartao-menu">
              {estado === "carregando" && (
                <>
                  <h1>A preparar câmara...</h1>
                  <div className="status-msg">
                    A carregar inteligência artificial das mãos...
                  </div>
                </>
              )}

              {estado === "pronto" && (
                <>
                  <span className="emblema">Aponta o dedo indicador</span>
                  <h1>Tudo Pronto!</h1>
                  <p>
                    Junta as duas mãos em cima das bolhas de sabão para as
                    rebentar.
                  </p>
                  <div className="botoes-menu">
                    <button
                      ref={btnComecarRef}
                      className={`btn-principal ${cursor.alvo === "comecar" ? "btn-foco-gesto" : ""}`}
                      onClick={iniciarPartida}
                    >
                      Começar Partida
                    </button>
                    <Link
                      ref={btnVoltarRef}
                      to="/"
                      className={`btn-secundario ${cursor.alvo === "voltar" ? "btn-foco-gesto" : ""}`}
                    >
                      Voltar ao Menu
                    </Link>
                  </div>
                </>
              )}

              {estado === "fim" && (
                <>
                  <h1>Tempo Esgotado!</h1>
                  <p className="pontuacao-final">
                    Conseguiste <strong>{pontos} pontos</strong>!
                  </p>
                  <div className="botoes-menu">
                    <button
                      ref={btnComecarRef}
                      className={`btn-principal ${cursor.alvo === "comecar" ? "btn-foco-gesto" : ""}`}
                      onClick={iniciarPartida}
                    >
                      Jogar Outra Vez
                    </button>
                    <Link to="/recordes" className="btn-secundario">
                      Ver Recordes
                    </Link>
                    <Link
                      ref={btnVoltarRef}
                      to="/"
                      className={`btn-secundario ${cursor.alvo === "voltar" ? "btn-foco-gesto" : ""}`}
                    >
                      Menu Principal
                    </Link>
                  </div>
                </>
              )}

              {estado === "erro" && (
                <>
                  <h1>Ops!</h1>
                  <div className="erro-msg">{erroMsg}</div>
                  <div className="botoes-menu" style={{ marginTop: "20px" }}>
                    <Link to="/" className="btn-secundario">
                      Voltar ao Menu
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
