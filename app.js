// --- MAPA Y SELECTORES ---
let map, marker;
let selectedLat = 0,
  selectedLon = 0;
let selectedCity = null;

// Inicializar mapa
function initMap() {
  map = L.map("map").setView([20, 0], 2);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);
  marker = L.marker([20, 0], { draggable: true }).addTo(map);
  // Mostrar ubicación seleccionada
  const locationDiv = document.createElement("div");
  locationDiv.id = "selected-location";
  locationDiv.style.textAlign = "center";
  locationDiv.style.fontSize = "1.15rem";
  locationDiv.style.fontWeight = "bold";
  locationDiv.style.margin = "1.1rem 0 0.2rem 0";
  locationDiv.style.color = "#0077ff";
  document.getElementById("weather-result").before(locationDiv);

  async function updateLocationName(lat, lon) {
    locationDiv.innerHTML =
      '<span style="opacity:0.7">Buscando ubicación...</span>';
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&count=1&language=es`
      );
      const data = await res.json();
      if (data.results && data.results[0]) {
        const city = data.results[0];
        selectedCity = city;
        let locText = '';
        if (city.name) {
          locText = `${city.name}${city.country ? ', <span style="font-weight:400">' + city.country + '</span>' : ''}`;
        } else if (city.country) {
          locText = `<span style="font-weight:400">${city.country}</span>`;
        } else {
          locText = `<span style='color:#888'>Lat: ${lat.toFixed(3)}, Lon: ${lon.toFixed(3)}</span>`;
        }
        locationDiv.innerHTML = `<span style="font-size:1.3em;">📍</span> <span>${locText}</span>`;
      } else {
        selectedCity = null;
        locationDiv.innerHTML = `<span style="font-size:1.3em;">📍</span> <span style='color:#888'>Lat: ${lat.toFixed(3)}, Lon: ${lon.toFixed(3)}</span>`;
      }
    } catch {
      selectedCity = null;
      locationDiv.innerHTML =
        '<span style="font-size:1.3em;">📍</span> <span>Ubicación desconocida</span>';
    }
  }
  // Inicial
  updateLocationName(selectedLat, selectedLon);
  marker.on("dragend", function (e) {
    const { lat, lng } = marker.getLatLng();
    selectedLat = lat;
    selectedLon = lng;
    updateLocationName(lat, lng);
  });
}
window.addEventListener("DOMContentLoaded", initMap);

// --- FORMULARIO CLIMA ---
document
  .getElementById("weather-form")
  .addEventListener("submit", async function (e) {
    e.preventDefault();
    const units = document.getElementById("units").value;
    const resultDiv = document.getElementById("weather-result");
    resultDiv.textContent = "Buscando...";

    let lat = selectedLat;
    let lon = selectedLon;
    let name = "Ubicación personalizada";
    if (selectedCity) {
      if (selectedCity.name) {
        name = `${selectedCity.name}${selectedCity.country ? ', ' + selectedCity.country : ''}`;
      } else if (selectedCity.country) {
        name = selectedCity.country;
      } else {
        name = `Lat: ${lat.toFixed(3)}, Lon: ${lon.toFixed(3)}`;
      }
    }
    let timezone = "Etc/GMT";

    // Paso 2: Obtener clima actual y más datos
    const tempUnit = units === "fahrenheit" ? "fahrenheit" : "celsius";
    const windUnit = units === "fahrenheit" ? "mph" : "kmh";
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=apparent_temperature,relative_humidity_2m,pressure_msl&temperature_unit=${tempUnit}&windspeed_unit=${windUnit}&timezone=${encodeURIComponent(
      timezone
    )}`;
    try {
      const weatherRes = await fetch(weatherUrl);
      const weatherData = await weatherRes.json();
      if (!weatherData.current_weather) {
        let msg = "No se pudo obtener el clima.";
        if (weatherData.reason) {
          msg += `<br><small style='color:#b00'>${weatherData.reason}</small>`;
        }
        msg += `<pre style='text-align:left;font-size:0.9em;background:#f8f8f8;padding:0.5em;border-radius:6px;overflow-x:auto;'>${JSON.stringify(
          weatherData,
          null,
          2
        )}</pre>`;
        resultDiv.innerHTML = msg;
        console.error("Respuesta de la API Open-Meteo:", weatherData);
        return;
      }
      const w = weatherData.current_weather || {};
      // Buscar datos horarios para la hora local
      let horaLocal = "-";
      let sensacion = "-";
      let humedad = "-";
      let presion = "-";
      if (weatherData.hourly && weatherData.hourly.time && w.time) {
        const now = w.time;
        const idx = weatherData.hourly.time.indexOf(now);
        if (idx !== -1) {
          sensacion = weatherData.hourly.apparent_temperature[idx] ?? "-";
          humedad = weatherData.hourly.relative_humidity_2m[idx] ?? "-";
          presion = weatherData.hourly.pressure_msl[idx] ?? "-";
          horaLocal = new Date(now).toLocaleString("es-ES", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
          });
        }
      }
      // Traducción simple de weathercode
      const weatherCodes = {
        0: "Despejado",
        1: "Principalmente despejado",
        2: "Parcialmente nublado",
        3: "Nublado",
        45: "Niebla",
        48: "Niebla con escarcha",
        51: "Llovizna ligera",
        53: "Llovizna moderada",
        55: "Llovizna densa",
        56: "Llovizna helada ligera",
        57: "Llovizna helada densa",
        61: "Lluvia ligera",
        63: "Lluvia moderada",
        65: "Lluvia intensa",
        66: "Lluvia helada ligera",
        67: "Lluvia helada intensa",
        71: "Nieve ligera",
        73: "Nieve moderada",
        75: "Nieve intensa",
        77: "Granos de nieve",
        80: "Chubascos ligeros",
        81: "Chubascos moderados",
        82: "Chubascos violentos",
        85: "Nieve ligera",
        86: "Nieve intensa",
        95: "Tormenta",
        96: "Tormenta con granizo leve",
        99: "Tormenta con granizo fuerte",
      };
      const condicion = weatherCodes[w.weathercode] || w.weathercode;
      // Iconos simples según condición
      const iconos = {
        Despejado: "☀️",
        "Principalmente despejado": "🌤️",
        "Parcialmente nublado": "⛅",
        Nublado: "☁️",
        Niebla: "🌫️",
        "Niebla con escarcha": "🌫️",
        "Llovizna ligera": "🌦️",
        "Llovizna moderada": "🌦️",
        "Llovizna densa": "🌧️",
        "Llovizna helada ligera": "🌧️",
        "Llovizna helada densa": "🌧️",
        "Lluvia ligera": "🌦️",
        "Lluvia moderada": "🌧️",
        "Lluvia intensa": "🌧️",
        "Lluvia helada ligera": "🌧️",
        "Lluvia helada intensa": "🌧️",
        "Nieve ligera": "❄️",
        "Nieve moderada": "❄️",
        "Nieve intensa": "❄️",
        "Granos de nieve": "❄️",
        "Chubascos ligeros": "🌦️",
        "Chubascos moderados": "🌧️",
        "Chubascos violentos": "🌧️",
        Tormenta: "⛈️",
        "Tormenta con granizo leve": "⛈️",
        "Tormenta con granizo fuerte": "⛈️",
      };
      const icono = iconos[condicion] || "🌡️";
      resultDiv.innerHTML = `
        <div class="weather-dashboard">
          <div class="weather-block">
            <div class="block-icon">${icono}</div>
            <div class="block-title">${name}</div>
            <div class="block-desc">${condicion || "-"}</div>
          </div>
          <div class="weather-block">
            <div class="block-title">Temperatura</div>
            <div class="block-value">${
              w.temperature !== undefined
                ? w.temperature + "°" + (units === "fahrenheit" ? "F" : "C")
                : "-"
            }</div>
            <div class="block-desc">Sensación: ${
              sensacion !== undefined
                ? sensacion + "°" + (units === "fahrenheit" ? "F" : "C")
                : "-"
            }</div>
          </div>
          <div class="weather-block">
            <div class="block-title">Humedad</div>
            <div class="block-value">${
              humedad !== undefined ? humedad + "%" : "-"
            }</div>
            <div class="block-desc">Presión: ${
              presion !== undefined ? presion + " hPa" : "-"
            }</div>
          </div>
          <div class="weather-block">
            <div class="block-title">Viento</div>
            <div class="block-value">${
              w.windspeed !== undefined
                ? w.windspeed + " " + (units === "fahrenheit" ? "mph" : "km/h")
                : "-"
            }</div>
            <div class="block-desc">Hora local: ${horaLocal}</div>
          </div>
        </div>
      `;
    } catch (err) {
      resultDiv.innerHTML = `<div style='color:#b00;font-weight:bold'>Error al consultar el clima</div><pre style='text-align:left;font-size:0.9em;background:#f8f8f8;padding:0.5em;border-radius:6px;overflow-x:auto;'>${
        err instanceof Error ? err.message : err
      }</pre>`;
      console.error("Error JS:", err);
    }
  });
