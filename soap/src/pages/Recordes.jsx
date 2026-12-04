import { useState } from "react";
import { Link } from "react-router-dom";

export default function Recordes() {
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

  return (
    <div className="pagina-centro">
      <div className="cartao-menu">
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
          <Link to="/jogar" className="btn-principal">
            Jogar Novamente
          </Link>
          {lista.length > 0 && (
            <button onClick={limparRecordes} className="btn-perigo">
              Limpar Recordes
            </button>
          )}
          <Link to="/" className="btn-secundario">
            Voltar ao Menu
          </Link>
        </div>
      </div>
    </div>
  );
}
