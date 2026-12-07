# Histórico de Mudanças & Contexto do Projeto — `A.M.B.E.R.`

**Base original:** `linha_montagem-v2.2`  
**Estado atual:** `A.M.B.E.R.`
**Data:** 07/12/2026

Este documento resume **o que veio na versão `v2.2`**, **como o projeto está agora**, **por que cada mudança foi feita**, **o que foi preservado intacto** e **as pendências para fechar a integração**.

---

## 1. Visão Geral (Antes vs. Agora)

| Aspecto | Como veio (`v2.2`) | Como está agora (`A.M.B.E.R.`) |
| :--- | :--- | :--- |
| **Identidade visual** | Cabeçalho genérico `SCADA — WEG Digital Systems`, sidebar padrão Vuetify | Barra superior e menu lateral customizados **`A.M.B.E.R.`** (texto branco puro + ícone geométrico âmbar/laranja + acento industrial laranja **`#ff6b1a`** e grafite escuro, preservando verde para operação/OK e vermelho para alarme/intertravamento) |
| **Estabilidade do Node-RED** | **Loop infinito oculto** (`tpl_status` com `passthru: true` voltando para `fn_scada_core`) consumindo **1,45 GB+ de RAM** e causando quedas Socket.IO a cada ~45s | **Corrigido:** `passthru: false` + `else { return null; }` + `functionTimeout: 5000` (consumo normal ~`80–120 MB` RAM, sem quedas) |
| **Estado inicial no boot** | SCADA iniciava `RODANDO`, enquanto ESP32 e 3D iniciavam `PARADA` | Todos iniciam sincronizados em **PARADA** (`PARADA_MANUAL`) até o operador acionar **INICIAR** (ou existir comando `LIGAR` retido no broker) |
| **Áudio e feedback** | Nenhum som | **Motor de áudio industrial** via Web Audio API (estalo de relé no Start/Stop, zumbido suave contínuo do motor, buzina de intertravamento, bip de sensor, sons táteis nos botões) + botão global **MUDO** |
| **Aba de testes** | `Simulador MQTT` com botões chapados verde/vermelho e visual antigo | Renomeada para **`Bancada de Testes`** com visual integrado ao SCADA (botões grafite com borda/barra lateral, grupos renomeados e stream de telemetria limpo) |
| **Indicadores (`/analytics`)** | Cards simples sem filtros no histórico | Cards estilizados, barras de participação (`%`) nos tipos de peça (ocultas quando contagem = `0`), animação suave nos KPIs e **filtros + busca** na tabela de inspeções |
| **Esteira 3D (`esteira-3d`)** | Página completa duplicada + 24 arquivos `.stl` de impressão 3D (~2,6 MB / 100k+ tris em cena) | **1 único `esteira.glb` otimizado** (`302,4 KB` / `16.754` tris) gerado dos `.stl` originais (sem peças internas ocultas, alumínio escovado + tampas em alumínio + 27 parafusos M4 Phillips + gravação `A.M.B.E.R.` no topo da caixa redutora + correia preta via `InstancedMesh` + fade-out suave nas peças), modo somente embutido, presets suaves (`Geral`, `CAM-01`, `Topo`) e alerta pulsante |
| **Tamanho da pasta** | **`31,86 MB`** (com cache `.pio/` e `gearbox-source/` duplicado) | **`~570 KB`** (**−98,2%**), com `.gitignore` pronto para Git |
| **Arquivos ausentes na cópia** | `docker-compose.yml` e `esp32/serial_mqtt_bridge.py` faltando na pasta de trabalho | **Restaurados** a partir da `v2.2` original |

---

## 2. Detalhamento Técnico das Alterações

### A. Correções Críticas ("Inviáveis")
1. **Fim do loop infinito no Node-RED (`nodered/data/flows.json`):**
   - *Problema:* O card principal (`tpl_status`) tinha `"passthru": true` ligado de volta ao `fn_scada_core`. Toda atualização de tela voltava ao `fn_scada_core` sem `topic`, caía no fim da função (sem `else return null`) e era retransmitida milhares de vezes por segundo — chegando a **`1.446,9 MB` de RAM** (+~240 MB/min) e derrubando clientes por `ping timeout`.
   - *Correção:* `"passthru": false` e `"storeOutMessages": false` em `tpl_status`, `tpl_kpis`, `tpl_log`, `tpl_mqtt_mon` e `tpl_pecas_count`; adicionado `else { return null; }` no `fn_scada_core`.
   - *Proteção extra (`nodered/data/settings.js`):* `functionTimeout` alterado de `0` (infinito) para `5000` ms; `functionExternalModules` alterado para `false` (não usado).
2. **Alinhamento de boot e métricas (`fn_scada_core`):**
   - Estado inicial alterado de `'RODANDO'` para `'PARADA_MANUAL'` para coincidir com o boot seguro do ESP32 e do `esteira-3d`.
   - Janela de `pecasPorMinuto` agora usa `nowMs` do servidor (evitando ficar travada em `0` caso o relógio do PC de visão esteja dessincronizado).
   - Retornos antecipados de payload inválido ajustados de 10 para 11 posições (compatível com `outputs: 11`).
3. **Sincronia de defeito no `linha/visao` (`tpl_status` → `esteira-3d/src/main.js`):**
   - Ao contabilizar nova peça, `tpl_status` envia `{ type: 'INSPECTION_RESULT', isReject }` ao iframe via `postMessage` (sem alterar nenhum tópico MQTT). O 3D agora pisca o laser em vermelho e ativa o contorno pulsante na peça bloqueada pelo filtro.
4. **Restauração de arquivos essenciais:**
   - `docker-compose.yml` restaurado na raiz.
   - `esp32/serial_mqtt_bridge.py` restaurado em `esp32/`.
5. **Limpeza de peso morto (`31,86 MB` → `2,83 MB`):**
   - Removidos apenas arquivos gerados/duplicados (o pacote original permanece intacto no backup `linha_montagem-v2.2` do usuário):
     - `esp32/esteira_atuador/.pio/` (`23,52 MB`)
     - `esp32/esteira_atuador/compile_commands.json` (`182,5 KB`)
     - `esp32/esteira_atuador/.vscode/c_cpp_properties.json` (`103,3 KB`)
     - `esteira-3d/public/models/gearbox-source/` (`5,21 MB` — cópias duplicadas + PNGs + `Part1.SLDPRT`)
     - `nodered/data/.config.nodes.json.backup` e `.config.runtime.json.backup` (`25,9 KB`)
   - Criado `.gitignore` na raiz para manter o repositório Git sempre leve.
6. **Docker (`nodered/Dockerfile`):**
   - Substituída flag depreciada `--only=production` por `--omit=dev`.

### B. Identidade Visual `A.M.B.E.R.` & Experiência (SCADA)
- **Barra superior (`tpl_amber_shell`, `templateScope: "widget:ui"`):**
  - Marca **`A.M.B.E.R.`** em branco puro + ícone hexagonal em gradiente laranja/vermelho (`#ff6b1a → #dc2626`) — único destaque laranja da interface — + favicon SVG correspondente.
  - HUD à direita com status do motor (`MOTOR ATIVO` / `MOTOR PARADO` / `INTERTRAVADA`), botão global **`ÁUDIO / MUDO`** e relógio digital.
  - `Teleport` protegido com `waitForTargets()` (limite de 150 tentativas / ~12s) para garantir renderização da barra superior mesmo em recarregamentos rápidos.
- **Menu lateral e fundo (`tpl_global_style`):**
  - Micro-grid técnico no fundo, sidebar escura com rótulo `PAINEL DE CONTROLE`, barra ciano no item ativo e cabeçalhos de grupo em caixa alta monoespaçada.
  - Removidas regras CSS duplicadas e seletores frágeis `[style*="rgb(...)"]`, substituídos por classes explícitas `amber-btn-ok` e `amber-btn-nok`.
- **Motor de Áudio Industrial (`window.__AMBER_AUDIO__`):**
  - Start (estalo de relé + rampa de aceleração), zumbido ambiente contínuo sutil enquanto rodando, Stop (desarme + desaceleração), Intertravamento (buzina bitonal), Conforme (pulso óptico) e sons táteis nos botões (`OK`, `BLOQ`, `Marcar Todas`, `Limpar`/`ZERAR`, `LANÇAR NA ESTEIRA`, `Simular Peça Conforme`/`Defeituosa`, abas e filtros).
  - Botão **MUDO** ligado a um `masterBus` único + `AudioContext.suspend()` + persistência em `localStorage` (`amber_muted`), silenciando 100% do áudio imediatamente.
- **Abas atualizadas:**
  - **Operação da Linha (`/dashboard/scada`):** removido link *"Abrir 3D em tela cheia"*; filtro modular estilizado com sons.
  - **Indicadores & Histórico (`/dashboard/analytics`):** KPIs com destaque ciano, cards de produção por peça com `%` e barra inferior (visível somente quando contagem > `0`), histórico com filtros rápidos (`Todas`, `Conformes`, `Não Conformes`) e campo de busca.
  - **Bancada de Testes (`/dashboard/simulador`):** renomeada de *Simulador MQTT*; grupos *Lançamento Manual de Peças*, *Testes de Inspeção & Automação* e *Telemetria da Linha*; badge `TX` em prata/branco (removendo amarelo antigo).

### C. `esteira-3d` (Modelo `esteira.glb` otimizado & interface embutida)
- Substituídos os 24 arquivos `.stl` originais por **1 único arquivo `esteira-3d/public/models/esteira.glb` (`302,4 KB`, `16.754` triângulos)** preservando exatamente a geometria e montagem da esteira física, com eixo **Y para cima** e base apoiada em `Y = 0`:
  - `estrutura` + `plugs_estrutura` + `tampas_pretas` (3 tampas, incluindo a 3ª tampa no lado da caixa redutora): acabamento em **alumínio escovado** procedural (`RoomEnvironment`), furos preenchidos rente à face e gravação antiga `printsbyjayy` removida e substituída por marcação a laser **`A.M.B.E.R. · 1:3 DRIVE UNIT`**.
  - **27 parafusos M4 cabeça chata Phillips** (`Ø6,4 mm`, cinza metálico) encaixados nas 3 tampas (12), laterais da estrutura (7), traseira da caixa redutora (4) e laterais `±X` da caixa redutora (4).
  - `transmissao`: eixos e pinhões visíveis em aço escuro (espaçadores internos ocultos removidos).
  - `elo_esteira` e `pino_esteira`: renderizados como `InstancedMesh` (25 elos + 24 pinos em apenas 2 draw calls) em correia preta.
  - Suporte em L e câmera `CAM-01` em laranja **`#ff6b1a`** com lente, LED de status, feixe óptico pulsante e moldura da zona de leitura.
  - Peças inspecionadas (`triangle`, `square`, `circle` em `black`, `red`, `white`) com geometria extrudada chanfrada, contorno claro para peças pretas, halo vermelho pulsante para defeitos e **fade-out suave** no final da esteira com liberação de memória (`dispose()`).
- Limpeza do `esteira-3d/src/style.css` (`13 KB` → `2,2 KB`), removendo todo CSS morto da antiga página standalone.
- Alinhado `parseVisionPiece` no `esteira-3d` para aceitar exatamente as mesmas chaves JSON do `fn_scada_core` no Node-RED (`class`, `classe`, `tag`, `label`, `objeto`, `peca`, `cor_poligono`, `resultado`, `status`).

### D. Contrato MQTT & Ponte Serial Resiliente
- Criado `docs/CONTRATO_MQTT_VISAO.md` focado no fluxo único em **`linha/visao`** (`class`, `timestamp`, `confidence`) + `linha/esteira/comando`, fluxo de intertravamento e exemplo pronto em Python (`paho-mqtt`).
- Adicionada reconexão automática controlada (backoff progressivo `2s → 10s`, limite de 5 tentativas sem loop infinito) em `esp32/serial_mqtt_bridge.py`.

---

## 3. O que NÃO foi alterado (de propósito)
- **`esp32/esteira_atuador/src/main.cpp` e `platformio.ini`:** intactos (evita divergência com a placa física já gravada).
- **Nomes dos tópicos MQTT e payloads:** mantidos (`linha/visao`, `linha/inspecao`, `linha/esteira/comando`).
- **Host `"mosquitto"` no `flows.json`:** mantido para continuar funcionando normalmente no Docker.
- **`mosquitto/config/mosquitto.conf`:** mantido sem senha e sem TLS (rede local isolada).

---

## 4. Checklist de Pendências (Próximos Passos)

- [x] **Substituir o modelo 3D pelo definitivo leve (`.glb`):** 24 `.stl` originais otimizados e consolidados em `esteira-3d/public/models/esteira.glb` (`227,6 KB`, `12.844` triângulos), com eixo Y para cima, base em `Y = 0`, sem peças internas ocultas, `InstancedMesh` nos elos/pinos e cores alumínio/cinza claro + correia preta.
- [ ] **Validar o contrato MQTT (`docs/CONTRATO_MQTT_VISAO.md`) com o responsável da visão computacional** (confirmar IP, tópico `linha/visao`, chave `"class"` e debounce entre peças).
- [ ] **Adicionar o diagrama elétrico atualizado** na pasta `docs/` (o antigo foi removido).
- [ ] **Criar repositório privado no GitHub** e publicar a primeira **Release** (`.zip` definitivo).

