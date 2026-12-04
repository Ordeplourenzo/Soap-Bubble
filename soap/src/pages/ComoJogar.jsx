import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CursorGestos from "../components/CursorGestos";

export default function ComoJogar() {
  const navigate = useNavigate();
  const btnJogarRef = useRef(null);
  const btnVoltarRef = useRef(null);
  const [alvo, setAlvo] = useState("");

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
        <h1>Como Jogar</h1>
        <ul className="lista-regras">
          <li>
            <strong>1. Posiciona-te:</strong> Fica a cerca de 1 metro da câmara
            num local iluminado.
          </li>
          <li>
            <strong>2. Mostra as duas mãos:</strong> Vais ver um círculo azul no
            centro de cada palma.
          </li>
          <li>
            <strong>3. Bate palmas nas bolhas:</strong> Junta as duas mãos em
            cima de uma bolha para ativar a energia dourada e rebentá-la (+10
            pontos).
          </li>
          <li>
            <strong>4. Tempo limite:</strong> Tens 60 segundos para bater o teu
            recorde!
          </li>
        </ul>

        <div className="botoes-menu">
          <Link
            ref={btnJogarRef}
            to="/jogar"
            className={`btn-principal ${alvo === "jogar" ? "btn-foco-gesto" : ""}`}
          >
            Começar Partida
          </Link>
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
