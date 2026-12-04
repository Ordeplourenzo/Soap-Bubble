import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HandLandmarker } from "@mediapipe/tasks-vision";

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
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [estado, setEstado] = useState("carregando");
  const [erroMsg, setErroMsg] = useState("");
  const [pontos, setPontos] = useState(0);
  const [tempoRestante, setTempoRestante] = useState(60);

  const jogoRef = useRef({
    rodando: false,
    bolhas: [],
    particulas: [],
    ultimoSpawn: 0,
    palmaAte: 0,
    ultimoPontoPalma: null,
    pontosAtuais: 0,
    handLandmarker: null,
    audioCtx: null,
    animId: null,
  });

  useEffect(() => {
    let ativo = true;

    async function carregarModelo() {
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
        setEstado("pronto");
      } catch (err) {
        if (ativo) {
          setErroMsg(
            "Erro ao carregar o modelo: " + (err?.message || String(err)),
          );
          setEstado("erro");
        }
      }
    }

    carregarModelo();

    return () => {
      ativo = false;
      jogoRef.current.rodando = false;
      if (jogoRef.current.animId) cancelAnimationFrame(jogoRef.current.animId);
      if (jogoRef.current.handLandmarker)
        jogoRef.current.handLandmarker.close();
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);
  useEffect(() => {
    if (estado !== "jogando") return;
    const intervalo = setInterval(() => {
      setTempoRestante((t) => {
        if (t <= 1) {
          clearInterval(intervalo);
          jogoRef.current.rodando = false;
          guardarRecorde(jogoRef.current.pontosAtuais);
          setEstado("fim");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(intervalo);
  }, [estado]);

  const iniciarJogo = async () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!jogoRef.current.audioCtx && AudioContext) {
        jogoRef.current.audioCtx = new AudioContext();
      }

      if (!videoRef.current.srcObject) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: "user" },
          audio: false,
        });
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      jogoRef.current.bolhas = [];
      jogoRef.current.particulas = [];
      jogoRef.current.ultimoSpawn = performance.now();
      jogoRef.current.pontosAtuais = 0;
      jogoRef.current.palmaAte = 0;
      jogoRef.current.rodando = true;
      setPontos(0);
      setTempoRestante(60);
      setEstado("jogando");

      loopJogo();
    } catch {
      setErroMsg("Não foi possível aceder à câmara. Verifique as permissões.");
      setEstado("erro");
    }
  };

  const criarBolha = (largura) => {
    const raio = 30 + Math.random() * 28;
    return {
      x: raio + Math.random() * (largura - raio * 2),
      y: -raio - 10,
      raio,
      velY: 1.1 + Math.random() * 1.4,
      faseOscilacao: Math.random() * Math.PI * 2,
      velOscilacao: 0.02 + Math.random() * 0.03,
      matiz: Math.floor(Math.random() * 360),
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
    grad.addColorStop(0, "rgba(255, 255, 255, 0.35)");
    grad.addColorStop(0.55, `hsla(${b.matiz}, 85%, 70%, 0.12)`);
    grad.addColorStop(0.85, `hsla(${(b.matiz + 120) % 360}, 90%, 65%, 0.35)`);
    grad.addColorStop(1, `hsla(${(b.matiz + 240) % 360}, 95%, 75%, 0.75)`);

    ctx.beginPath();
    ctx.arc(0, 0, b.raio, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.stroke();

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
    ctx.restore();
  };
  const loopJogo = () => {
    const state = jogoRef.current;
    if (!state.rodando) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (video.videoWidth && canvas.width !== video.videoWidth) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    const largura = canvas.width;
    const altura = canvas.height;
    const agora = performance.now();

    ctx.clearRect(0, 0, largura, altura);

    let pontoPalma = null;
    if (state.handLandmarker && video.readyState >= 2) {
      const resultados = state.handLandmarker.detectForVideo(video, agora);
      const maos = resultados.landmarks || [];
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
        const limitePalma = largura * 0.16;

        ctx.beginPath();
        ctx.moveTo(mao1.x, mao1.y);
        ctx.lineTo(mao2.x, mao2.y);
        ctx.strokeStyle =
          distanciaMaos < limitePalma ? "#facc15" : "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = distanciaMaos < limitePalma ? 5 : 2;
        ctx.stroke();

        if (distanciaMaos < limitePalma) {
          state.palmaAte = agora + 220;
          state.ultimoPontoPalma = {
            x: (mao1.x + mao2.x) / 2,
            y: (mao1.y + mao2.y) / 2,
          };
        }
      }

      if (agora < state.palmaAte && state.ultimoPontoPalma) {
        pontoPalma = state.ultimoPontoPalma;
        ctx.beginPath();
        ctx.arc(pontoPalma.x, pontoPalma.y, 75, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#facc15";
        ctx.stroke();
      }
    }

    if (agora - state.ultimoSpawn > 750) {
      state.bolhas.push(criarBolha(largura));
      state.ultimoSpawn = agora;
    }

    let pontosGanhos = 0;
    state.bolhas = state.bolhas.filter((b) => {
      b.y += b.velY;
      b.faseOscilacao += b.velOscilacao;
      b.x += Math.sin(b.faseOscilacao) * 1.1;
      b.matiz = (b.matiz + 0.6) % 360;

      if (
        pontoPalma &&
        Math.hypot(pontoPalma.x - b.x, pontoPalma.y - b.y) < b.raio + 75
      ) {
        pontosGanhos += 10;
        criarParticulas(b.x, b.y, b.matiz);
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

    state.animId = requestAnimationFrame(loopJogo);
  };

  return (
    <div className="jogo-wrapper">
      <div className="palco">
        <video ref={videoRef} className="webcam-espelhada" playsInline muted />
        <canvas ref={canvasRef} className="camada-jogo" />
        {estado === "jogando" && (
          <div className="hud">
            <Link to="/" className="btn-sair">
              Sair
            </Link>
            <span className="tempo">Tempo: {tempoRestante}s</span>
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
                  <h1>Tudo Pronto!</h1>
                  <p>
                    Junta as duas mãos em cima das bolhas de sabão para as
                    rebentar.
                  </p>
                  <div className="botoes-menu">
                    <button className="btn-principal" onClick={iniciarJogo}>
                      Ligar Câmara e Começar
                    </button>
                    <Link to="/" className="btn-secundario">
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
                    <button className="btn-principal" onClick={iniciarJogo}>
                      Jogar Outra Vez
                    </button>
                    <Link to="/recordes" className="btn-secundario">
                      Ver Recordes
                    </Link>
                    <Link to="/" className="btn-secundario">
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
