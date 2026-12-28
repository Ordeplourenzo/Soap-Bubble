import { useEffect, useState } from "react";

export function useVento() {
  const [vento, setVento] = useState({
    velocidade: 0, // km/h
    direcao: 0, // graus (0 a 360)
    empurraoX: 0, // forca horizontal aplicada no canvas
    carregado: false,
  });

  useEffect(() => {
    let ativo = true;

    async function obterVento(lat, lon) {
      try {
        const url = new URL("https://open-meteo.com");
        url.hostname = "https://open-meteo.com";
        url.pathname = "/v1/forecast";
        url.searchParams.set("latitude", lat);
        url.searchParams.set("longitude", lon);
        url.searchParams.set("current", "wind_speed_10m,wind_direction_10m");

        const resposta = await fetch(url.toString());
        const dados = await resposta.json();

        if (!ativo || !dados.current) return;

        const vel = dados.current.wind_speed_10m || 0;
        const dir = dados.current.wind_direction_10m || 0;

        // Converter direcao meteorologica (de onde sopra) para sentido horizontal (-1 esquerda, +1 direita)
        const radianos = ((dir + 180) * Math.PI) / 180;
        const sentidoX = Math.sin(radianos);

        // Escalar a velocidade (km/h) para pixels por frame no jogo (limite maximo suave)
        const forca = Math.min(vel * 0.12, 3.5);

        setVento({
          velocidade: vel,
          direcao: dir,
          empurraoX: sentidoX * forca,
          carregado: true,
        });
      } catch {
        // Em caso de falha de rede, mantem vento neutro
      }
    }

    // Tenta obter a localizacao real do jogador; se recusar, usa Barcelos (41.5388, -8.6151)
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => obterVento(pos.coords.latitude, pos.coords.longitude),
        () => obterVento(41.5388, -8.6151),
        { timeout: 5000 },
      );
    } else {
      obterVento(41.5388, -8.6151);
    }

    return () => {
      ativo = false;
    };
  }, []);

  return vento;
}
