# Esteira STL 3D com MQTT

Este projeto monta a esteira com os STL do conjunto encontrado no Downloads, e a caixa de engrenagens com os STL do respectivo arquivo compactado. As geometrias são centralizadas e colocadas nas posições de montagem em milímetros. Não há peças mecânicas provisórias. As placas e pinos da faixa percorrem o circuito calculado entre os dois eixos.

## Executar

1. Instale Node.js 20 ou mais recente.
2. Nesta pasta, rode `npm install`.
3. Rode `npm run dev` e abra o endereço local mostrado pelo Vite.
4. Para gerar a versão de distribuição, rode `npm run build`; `npm run preview` abre essa versão localmente.

## STL usados

Os STL do transportador estão em `public/models/`. A caixa de engrenagens usa STL em `public/models/gearbox/`. Os dois conjuntos foram encontrados nas pastas/arquivos baixados deste projeto e foram copiados sem alterar os arquivos. O manifesto `src/modelManifest.js` documenta a montagem em coordenadas CAD.

A montagem segue o BOM do pacote da esteira: dois perfis laterais, guia/conector, dois tirantes, apoio da caixa, carcaça e engrenagens, dois eixos, chave, quatro pinhões, espaçadores, três retentores, 25 placas e 24 pinos. O terceiro retentor fica no eixo motriz, do lado da gearbox, paralelo ao retentor da face oposta; ele fica oculto atrás da caixa neste ângulo. A caixa é posicionada fora do perfil lateral; `Box3` alinha a face de saída da carcaça com a face externa do perfil junto ao eixo. A orientação instalada aplica a correção de 180° no eixo X; o percurso dos elos é espelhado para manter o deck em cima e os sulcos voltados aos pinhões.

**Peça ainda não exibida:** o modelo do motor 28BYJ-48 veio como `public/models/gearbox-source/files/Part1.SLDPRT`, não como STL. O app carrega STL, então essa peça precisa ser exportada em milímetros para `public/models/gearbox/stepper_motor.stl` para fechar visualmente a carcaça como na referência. O restante da caixa usa os STL originais; nenhuma geometria substituta foi inventada.

## Objetos e controles

A tela começa com seis peças de transporte em formato triangular, quadrado e circular, nas cores preta, vermelha e branca. O botão iniciar/parar move ou pausa as 25 placas e as peças. “Adicionar peça colorida” cria outra peça.

Os controles técnicos fornecem posição X/Y/Z em milímetros e rotação para a estrutura, caixa de engrenagens e transmissão. O botão de exportação imprime os valores no console.

## MQTT por WebSockets

O painel usa o broker de demonstração `wss://broker.emqx.io:8084/mqtt` e o tópico `conveyor/demo/#`. Envie mensagens JSON, por exemplo:

```json
{ "action": "start" }
{ "action": "stop" }
{ "type": "box", "shape": "triangle", "color": "red" }
```

`shape` pode ser `triangle`, `square` ou `circle`; `color` aceita `black`, `red`, `white` ou código hexadecimal.

## Origem dos modelos

O conjunto mecânico veio dos pacotes Thingiverse 7164048 (esteira) e 7162998 (caixa de engrenagens), de printsbyjayy. Os modelos foram mantidos em STL; as instruções e quantidades do BOM estão no `README.txt` incluído na pasta `public/models/gearbox-source/` e no arquivo original da esteira, conforme licença mantida junto do material de origem.
