# Como passar a esteira para o site

## Opção mais simples: hospedar separada e incorporar

1. Envie `conveyor-belt-project.zip` ao seu amigo por um meio que vocês já usam, como Drive, OneDrive ou pendrive.
2. Ele extrai o ZIP e, na pasta `conveyor-belt`, instala Node.js 20 ou mais recente.
3. No terminal, dentro da pasta do projeto, executa:

   ```sh
   npm install
   npm run dev
   ```

   Isso abre a prévia local. Para publicar, executa `npm run build` e envia o conteúdo da pasta `dist/` para uma hospedagem de site estático.
4. Depois de publicar, ele incorpora a URL da esteira na página dele com:

   ```html
   <div class="esteira-embed">
     <iframe
       src="https://URL-PUBLICADA-DA-ESTEIRA/"
       title="Esteira transportadora 3D"
       loading="lazy">
     </iframe>
   </div>

   <style>
     .esteira-embed { width: 100%; min-height: 720px; }
     .esteira-embed iframe {
       display: block; width: 100%; height: 800px; border: 0;
       border-radius: 12px;
     }
   </style>
   ```

   Ele troca `https://URL-PUBLICADA-DA-ESTEIRA/` pela URL real da hospedagem. A hospedagem deve permitir que a página seja aberta dentro de um iframe.

## Opção integrada: colocar tudo no mesmo projeto Vite

Copiar estes itens para o site dele, mantendo a pasta dos modelos:

- `src/main.js`
- `src/modelManifest.js`
- `src/style.css`
- todo o conteúdo de `public/models/`
- a marcação da interface de `index.html` (os controles têm IDs usados por `main.js`)

No projeto dele, instalar as dependências que faltarem:

```sh
npm install three mqtt
```

Ele precisa manter a marcação HTML e os caminhos de `public/models/` compatíveis com o código. Se o site for publicado em uma subpasta, como `site.com/esteira/`, deve configurar a base do Vite e ajustar o caminho dos modelos; hospedar em uma raiz ou subdomínio evita esse ajuste.

## Arquivos incluídos

O ZIP contém os arquivos do projeto, os STL do transportador e da caixa, os arquivos de origem e as instruções. `node_modules/` não vai no ZIP: o `npm install` recria as dependências na máquina dele.

O motor fornecido como `Part1.SLDPRT` está incluído como arquivo de origem, mas não é carregado pelo app, que lê STL. A esteira e os controles funcionam sem Inventor.

Para um site público, troquem o broker e o tópico MQTT de demonstração por valores próprios; o tópico de demonstração é público.
