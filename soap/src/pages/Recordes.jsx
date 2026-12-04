import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CursorGestos from "../components/CursorGestos";

export default function Recordes() {
  const navigate = useNavigate();
  const btnJogarRef = useRef(null);
  const btnVoltarRef = useRef(null);
  const [alvo, setAlvo] = useState("");

  const [lista, setLista] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("soap_bubble_recordes") || "[]");
    } catch {
      return [];
    }
  });

  const limparRecordes = () => {
    localStorage.removeItem("soap_bubble_recordes");
    setLista([]);
  };

  const botoes = useMemo(
    () => [
      { id: "jogar", ref: btnJogarRef, acao: () => navigate("/jogar") },
      { id: "voltar", ref: btnVoltarRef, acao: () => navigate("/") },
    ],
    [navigate],
  );

  return (
    <div className="pagina-centro">
      <CursorGestos botoes={botoes} onAlvoChange={setAlvo} />

      <div className="cartao-menu" style={{ zIndex: 10 }}>
        <span className="emblema">Aponta o dedo indicador</span>
        <h1>Melhores Pontuações</h1>

        {lista.length === 0 ? (
          <p>
            Ainda não tens pontuações registadas. Faz a tua primeira partida!
          </p>
        ) : (
          <ol className="lista-recordes">
            {lista.map((item, idx) => (
              <li key={idx}>
                <span>
                  #{idx + 1} — {item.data}
                </span>
                <strong>{item.pontos} pts</strong>
              </li>
            ))}
          </ol>
        )}

        <div className="botoes-menu">
          <Link
            ref={btnJogarRef}
            to="/jogar"
            className={`btn-principal ${alvo === "jogar" ? "btn-foco-gesto" : ""}`}
          >
            Jogar Novamente
          </Link>
          {lista.length > 0 && (
            <button onClick={limparRecordes} className="btn-perigo">
              Limpar Recordes
            </button>
          )}
          <Link
            ref={btnVoltarRef}
            to="/"
            className={`btn-secundario ${alvo === "voltar" ? "btn-foco-gesto" : ""}`}
          >
            Voltar ao Menu
          </Link>
        </div>
      </div>
    </div>
  );
}
