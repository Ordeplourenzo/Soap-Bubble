import { Link } from "react-router-dom";

export default function Inicio() {
  return (
    <div className="pagina-centro">
      <div className="cartao-menu">
        <span className="emblema">Edição Câmara IA</span>
        <h1>Bola de Soap Bubble</h1>
        <p>
          Rebenta as bolhas de sabão antes que caiam juntando as duas mãos em
          frente à câmara!
        </p>

        <div className="botoes-menu">
          <Link to="/jogar" className="btn-principal">
            Jogar Agora
          </Link>
          <Link to="/como-jogar" className="btn-secundario">
            Como Jogar
          </Link>
          <Link to="/recordes" className="btn-secundario">
            Recordes
          </Link>
        </div>
      </div>
    </div>
  );
}
