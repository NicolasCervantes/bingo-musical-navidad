# Bingo musical en vivo

Necesita Node 18 o superior. No hay que instalar nada más.

## Jugar en una casa, con todos en el mismo Wi-Fi

1. En el computador de la pantalla principal, abre una terminal en esta carpeta.
2. Ejecuta `node server.js`.
3. Abre http://localhost:3000. El QR ya apunta a la dirección del computador en la red.
4. Si los celulares no cargan, permite Node en el firewall y revisa que no estén en una red de invitados.

El computador necesita internet para mostrar el QR y las tipografías.

## Publicarlo en internet, sin instalar nada (Render, plan gratuito)

Se hace una vez, desde el navegador. Después todos entran con un enlace, desde cualquier red.

1. Descomprime el zip.
2. En github.com crea un repositorio y elige "uploading an existing file". Arrastra **el contenido** de esta carpeta, incluida la carpeta `public`, y guarda.
3. En render.com entra con tu cuenta de GitHub, crea un "Web Service" y elige ese repositorio.
4. Si pide el entorno, elige Node. Build command: `npm install`. Start command: `npm start`. Instancia: Free.
5. Abre la dirección que te entrega Render en el computador de la pantalla principal.

Ábrela unos minutos antes de jugar: el plan gratuito se duerme tras 15 minutos sin uso y tarda cerca de un minuto en despertar.

## Otros servidores

Súbelo a cualquier servicio que ejecute Node o contenedores (en AWS, por ejemplo, una instancia pequeña de EC2 o Lightsail). Comando: `npm start`. Puerto: variable `PORT`, 3000 por defecto.

- Usa **una sola instancia**: las partidas viven en memoria.
- Si hay un balanceador o proxy, sube el tiempo de inactividad a más de 30 segundos y desactiva el buffering, porque los avisos usan Server-Sent Events.
- Si el servidor se reinicia, la pantalla principal restaura la partida y los celulares se reconectan solos.

## Enlaces

- **Pantalla principal:** la dirección base. Guarda la partida en ese navegador.
- **Cartón:** el QR de la pantalla.
- **Organizador:** botón "Organizador". Permite controlar la partida, así que no lo compartas con los jugadores.
