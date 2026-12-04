import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Inicio from "./pages/Inicio";
import Jogo from "./pages/Jogo";
import ComoJogar from "./pages/ComoJogar";
import Recordes from "./pages/Recordes";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/jogar" element={<Jogo />} />
        <Route path="/como-jogar" element={<ComoJogar />} />
        <Route path="/recordes" element={<Recordes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
