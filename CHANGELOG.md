# Histórico de Mudanças & Contexto do Projeto — `A.M.B.E.R.`

**Base original:** `linha_montagem-v2.2`  
**Estado atual:** `A.M.B.E.R.`
**Data:** 06/12/2026

Este documento resume **o que veio na versão `v2.2`**, **como o projeto está agora**, **por que cada mudança foi feita**, **o que foi preservado intacto** e **as pendências para fechar a integração**.

---

## 1. Visão Geral (Antes vs. Agora)

| Aspecto | Como veio (`v2.2`) | Como está agora (`A.M.B.E.R.`) |
| :--- | :--- | :--- |
| **Identidade visual** | Cabeçalho genérico `SCADA — WEG Digital Systems`, sidebar padrão Vuetify | Barra superior e menu lateral customizados **`A.M.B.E.R.`** (texto branco puro + ícone geométrico laranja/vermelho como **único** ponto laranja + ciano `#00bbdb` e grafite escuro) |
| **Estabilidade do Node-RED** | **Loop infinito oculto** (`tpl_status` com `passthru: true` voltando para `fn_scada_core`) consumindo **1,45 GB+ de RAM** e causando quedas Socket.IO a cada ~45s | **Corrigido:** `passthru: false` + `else { return null; }` + `functionTimeout: 5000` (consumo normal ~`80–120 MB` RAM, sem quedas) |
| **Estado inicial no boot** | SCADA iniciava `RODANDO`, enquanto ESP32 e 3D iniciavam `PARADA` | Todos iniciam sincronizados em **PARADA** (`PARADA_MANUAL`) até o operador acionar **INICIAR** (ou existir comando `LIGAR` retido no broker) |
| **Áudio e feedback** | Nenhum som | **Motor de áudio industrial** via Web Audio API (estalo de relé no Start/Stop, zumbido suave contínuo do motor, buzina de intertravamento, bip de sensor, sons táteis nos botões) + botão global **MUDO** |
| **Aba de testes** | `Simulador MQTT` com botões chapados verde/vermelho e visual antigo | Renomeada para **`Bancada de Testes`** com visual integrado ao SCADA (botões grafite com borda/barra lateral, grupos renomeados e stream de telemetria limpo) |
| **Indicadores (`/analytics`)** | Cards simples sem filtros no histórico | Cards estilizados, barras de participação (`%`) nos tipos de peça (ocultas quando contagem = `0`), animação suave nos KPIs e **filtros + busca** na tabela de inspeções |
| **Esteira 3D (`esteira-3d`)** | Página completa duplicada acessível por link *"Abrir 3D em tela cheia"*, com sidebar, painel debug, modal de ajuda, selo `3D INTERATIVO` e barra inferior `25 PLACAS · 24 PINOS` | **Modo somente embutido** (link de tela cheia removido, sidebar/header/footer/debug/ajuda removidos), presets suaves de câmera (`Geral`, `CAM-01`, `Topo`), destaque vermelho pulsante de peça defeituosa sincronizado inclusive para `linha/visao` |
| **Tamanho da pasta** | **`31,86 MB`** (com cache `.pio/` e `gearbox-source/` duplicado) | **`2,83 MB`** (**−91,1%**), com `.gitignore` pronto para Git |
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

### C. `esteira-3d` (Limpeza da interface embutida)
- Removidos selo `3D INTERATIVO`, barra inferior `ESTEIRA PARADA / 25 PLACAS · 24 PINOS`, cabeçalho, coluna lateral de controle duplicada, painel de ajustes técnicos, rodapé e modal de ajuda.
- Adicionados presets suaves de câmera (`Geral`, `CAM-01`, `Topo`), respiração sutil do laser da `CAM-01` e destaque vermelho pulsante na peça reprovada.

---

## 3. O que NÃO foi alterado (de propósito)
- **`esp32/esteira_atuador/src/main.cpp` e `platformio.ini`:** intactos (evita divergência com a placa física já gravada).
- **Arquivos `.stl` em `esteira-3d/public/models/` e `gearbox/`:** todos intactos (aguardando novo modelo 3D definitivo).
- **Nomes dos tópicos MQTT e payloads:** mantidos (`linha/visao`, `linha/inspecao`, `linha/esteira/comando`).
- **Host `"mosquitto"` no `flows.json`:** mantido para continuar funcionando normalmente no Docker.
- **`mosquitto/config/mosquitto.conf`:** mantido sem senha e sem TLS (rede local isolada).

---

## 4. Checklist de Pendências (Próximos Passos)

- [ ] **Alinhar tópicos MQTT e JSON com o responsável da visão computacional** (confirmar se os tópicos `linha/visao`, `linha/inspecao`, `linha/esteira/comando` e o campo `"class"` estão exatamente iguais dos dois lados).
- [ ] **Substituir o modelo 3D pelo definitivo (`.glb`):**
  - Formato preferencial: **1 arquivo `.glb` (glTF 2.0 binário)**.
  - Sem peças internas na caixa de engrenagens (apenas casca externa, eliminando faces ocultas/encostadas).
  - Objetos separados: `estrutura` (estático), `pecas_grafite` (opcional), `elo_esteira` (1 único elo, ou faixa lisa para animação por textura) e marcador `cam_01`.
  - Eixo **Y para cima**, base no chão (`Y = 0`), centralizado em `(0, 0, 0)`, peças andando no **eixo X**; meta de **5.000 a 15.000 triângulos**.
- [ ] **Adicionar o diagrama elétrico atualizado** na pasta `docs/` (o antigo foi removido).
- [ ] **Criar repositório privado no GitHub** e publicar a primeira **Release** (`.zip` definitivo).

