import { Link } from "react-router-dom";

export default function ComoJogar() {
  return (
    <div className="pagina-centro">
      <div className="cartao-menu">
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
          <Link to="/jogar" className="btn-principal">
            Começar Partida
          </Link>
          <Link to="/" className="btn-secundario">
            Voltar ao Menu
          </Link>
        </div>
      </div>
    </div>
  );
}
