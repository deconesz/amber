# Modelos da esteira

Os arquivos STL deste diretório são usados diretamente pela cena. Os arquivos da caixa de engrenagens estão em `gearbox/`.

## Quantidades da montagem

- `Left_Frame.stl` e `Right_Frame.stl`: um de cada
- `conveyor_flight.stl`: 25 placas clonadas
- `conveyor_flight_pin.stl`: 24 pinos clonados
- `Shaft_Sprocket_1.stl`: quatro pinhões
- `Frame_Connecting_Rod_1.stl`: dois tirantes
- `Retainer_Cap_1.stl`: três retentores
- Eixos, espaçadores, guia/conector, apoio da caixa e carcaça conforme `src/modelManifest.js`

O eixo longo das placas está no X local e a largura no Z. As geometrias são centralizadas após carregar; as posições deste projeto restauram as coordenadas de montagem em milímetros e alinham a caixa à face externa do perfil usando `Box3`.
