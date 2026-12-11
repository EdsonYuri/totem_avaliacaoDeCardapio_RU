#include "secrets.h"
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h> // permite conexões HTTPS
#include <ArduinoJson.h> // permite interpretar dados JSON
#include <time.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>

#include <qrcode.h>

#define PIN_BOTAO_POSITIVO 14
#define PIN_BOTAO_NEUTRO 26
#define PIN_BOTAO_NEGATIVO 27
#define PIN_CLK 32
#define PIN_DT 33

#define TFT_CS 5
#define TFT_DC 2
#define TFT_RST 4

Adafruit_ILI9341 tft = Adafruit_ILI9341(TFT_CS, TFT_DC, TFT_RST);

volatile int avaPositiva = 0;
volatile int avaNeutra = 0;
volatile int avaNegativa = 0;

volatile unsigned long ultimoClique = 0;

volatile int avaliacoesPendentes = 0;
volatile int passosEncoder = 0;
volatile unsigned long ultimoTempoCredito = 0;

volatile bool tentouSemCredito = false;

volatile char ultimaAvaliacaoPendente = '\0'; // compartilhado entre interrupções e o loop '\0' = nenhuma avaliação na fila | 'P' = positiva | 'N' = neutra | 'X' = negativa

unsigned long tempoAviso = 0;
bool avisoAtivo = false;

unsigned long ultimaSincronizacaoCardapio = 0; // timestamp da ultima consulta ao supabase

// informações para o display
int cardapioIdAtivo = 1;   // Chave estrangeira (cardapio.id) enviada junto com cada voto
String turnoAtivoLabel = "ALMOCO";
String pratoAtivoNome = "Carregando...";
String urlAvaliacaoAtiva = "https://ru.ufrn.br/avaliar";  

const char* URL_AVALIACAO = "https://forms.gle/eJgbQT9jCQxa3pFH7";


// Converte caracteres para ASCII padrão permitindo a leitura com o display ILI9341
String sanitizarAscii(String texto) {
  texto.replace("á", "a"); texto.replace("Á", "A");
  texto.replace("à", "a"); texto.replace("À", "A");
  texto.replace("ã", "a"); texto.replace("Ã", "A");
  texto.replace("â", "a"); texto.replace("Â", "A");
  texto.replace("é", "e"); texto.replace("É", "E");
  texto.replace("ê", "e"); texto.replace("Ê", "E");
  texto.replace("í", "i"); texto.replace("Í", "I");
  texto.replace("ó", "o"); texto.replace("Ó", "O");
  texto.replace("õ", "o"); texto.replace("Õ", "O");
  texto.replace("ô", "o"); texto.replace("Ô", "O");
  texto.replace("ú", "u"); texto.replace("Ú", "U");
  texto.replace("ç", "c"); texto.replace("Ç", "C");
  return texto;
}


// Funções qrcode

void desenhaQrCode(const char* texto){
  //gera a estrutura do qrCode e reserva espaço na RAM para a versão 3 -qrcode_getBufferSize(3)-
  QRCode qrcode;
  uint8_t qrCodeData[qrcode_getBufferSize(4)];


  qrcode_initText(&qrcode, qrCodeData, 4, ECC_LOW, texto); // gera a matriz binária a partir do texto recebido

  //desenha o fundo branco do qrCode centralizando na janela do meio do display
  int escala = 5; // cada modulo do qrCode tem 5x5 pixels 
  int margem = 4;
  int tamanhoTotal = (qrcode.size * escala) + (margem*2);
  int fundoX = (240 - tamanhoTotal) / 2;
  int fundoY = 82;

  tft.fillRect(0, 78, 240, 190, ILI9341_BLACK);
  tft.fillRect(fundoX, fundoY, tamanhoTotal, tamanhoTotal, ILI9341_WHITE);

  // percorre linha e coluna da matriz e desenha seus valores no display 
  for(uint8_t y = 0; y < qrcode.size; y++){
    for (uint8_t x = 0; x < qrcode.size; x++){
      if(qrcode_getModule(&qrcode, x, y)){ // se o modulo da posição (x,y) da matriz for 1, desenha um quadrado preto no display
        tft.fillRect(
          fundoX + margem + (x * escala),
          fundoY + margem + (y * escala),
          escala, escala, ILI9341_BLACK
        );
      }
    }
  }
}
// funções de interação com botões

void IRAM_ATTR precionarBotao(void* arg){ // IRAM_ATTR diz ao compilador para guardar a função na memória RAM ao invés da flash
  volatile int* avaliacao = (volatile int*) arg; //volatile: força o compilador a ler e gravar direto na memoria RAM evitanto a cópia de variáveis para a memoria interna
  unsigned long tempoAtual = millis(); // unsigned long: aceita somente números positivos(estou registrando tempo). Como os valores negativos de double não são considerados eu consigo mais memória para dobrar sua capacidade de armazenamento de positivos
  if(tempoAtual - ultimoClique > 500){
    if(avaliacoesPendentes > 0){
      (*avaliacao)++;
      avaliacoesPendentes--;
      ultimoTempoCredito = millis();

      // Identifica qual contador recebeu a avaliação pelo endereço de memória e com 'ultimaAvaliacaoPendente'
      // sinaliza para loop enviar a alteração ao supabase
      if (avaliacao == &avaPositiva) ultimaAvaliacaoPendente = 'P';
      else if (avaliacao == &avaNeutra) ultimaAvaliacaoPendente = 'N';
      else if (avaliacao == &avaNegativa) ultimaAvaliacaoPendente = 'X';
    } else{
      tentouSemCredito = true;
    }
    ultimoClique = tempoAtual;
  }
}

// função catraca 

void IRAM_ATTR aoGirarEncoder(){
  if(digitalRead(PIN_DT) == HIGH) passosEncoder++;

  if(passosEncoder >= 7){
    avaliacoesPendentes++;
    passosEncoder = 0;
    ultimoTempoCredito = millis();
  }
}

// Funções do display

void desenharCabecalho() {
  // Retângulo azul no topo: x=0, y=0, largura=240, altura=50
  tft.fillRect(0, 0, 240, 50, ILI9341_NAVY);
  
  //linha 1, exibe o turno
  tft.setCursor(10, 6);
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_CYAN);
  String linhaTurno = "TURNO: " + sanitizarAscii(turnoAtivoLabel);
  linhaTurno.toUpperCase();
  tft.println(linhaTurno);

  //linha 2, exibe o nome do prato. Ambos vindo do banco
  tft.setCursor(10, 28);
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_WHITE);
  String nomeConvertido = sanitizarAscii(pratoAtivoNome);
  if (nomeConvertido.length() > 18) {
    nomeConvertido = nomeConvertido.substring(0, 18) + ".";
  }
  tft.println(nomeConvertido);
}

void atualizarCreditos() {
  tft.fillRect(0, 54, 240, 22, ILI9341_BLACK);

  tft.setTextSize(2);
  tft.setTextColor(ILI9341_YELLOW);

  tft.setCursor(30, 58);
  tft.print("Ava_pendente: ");
  tft.print(avaliacoesPendentes);
}

void mostrarConfirmacao() {
  tft.fillRect(0, 272, 240, 48, ILI9341_DARKGREEN);
  tft.drawRect(0, 272, 240, 48, ILI9341_GREEN);

  tft.setTextSize(2);
  tft.setTextColor(ILI9341_WHITE);

  tft.setCursor(66, 278);
  tft.print("Avaliacao");

  tft.setCursor(54, 298);
  tft.print("registrada!");

  avisoAtivo = true;
  tempoAviso = millis();
}

void mostraAviso() {
  tft.fillRect(0, 272, 240, 48, ILI9341_ORANGE);

  tft.setTextSize(2);
  tft.setTextColor(ILI9341_BLACK);

  tft.setCursor(54, 288);
  tft.print("Ja avaliou!");

  avisoAtivo = true;
  tempoAviso = millis();
}

void limparAviso() {
  tft.fillRect(0, 272, 240, 48, ILI9341_BLACK);
  avisoAtivo = false;
}

// recebe dia e turno e altera as respectivas variáveis baseando-se no horário
void preencheDiaETurnotual(int &diaSemana, String &turnoSlug){
  struct tm timeinfo; // lib <time.h>, guarda ano, mês, dia, hora, minuto e dia da semana

  // Se ainda não tiver sincronizado (retornar false), aplica um valor padrão para não travar o totem.
  if (!getLocalTime(&timeinfo)) { //tenta ler o relógio interno já sincronizado pelo ntp, se não estiver sincronizado aplica um valor padrao
    Serial.println("Aviso: Relogio NTP ainda nao sincronizado. Usando fallback.");
    diaSemana = 1;
    turnoSlug = "almoco"; 
    return;
  }
  diaSemana = timeinfo.tm_wday; // define domingo =0, segunda= 1 {...}

  int minutosDoDia = (timeinfo.tm_hour * 60) + timeinfo.tm_min; // converte hora e minuto para o total de minutos passaods desde 00:00

  // define o turno com base no horário local (baseado nos momento passados depois das 00:00)
  if (minutosDoDia < 10 * 60) {
    turnoSlug = "desjejum"; 
  } else if (minutosDoDia < 15 * 60) {
    turnoSlug = "almoco"; 
  } else {
    turnoSlug = "jantar"; 
  }
}

void buscarCardapioAtivo() {
  if (WiFi.status() != WL_CONNECTED) return; // so faz requisição se o wifi estiver ativo

  // Descobre o dia da semana e o turno via NTP
  int diaSemana = 1;
  String turnoSlug = "almoco";
  preencheDiaETurnotual(diaSemana, turnoSlug);

  // monta a URL da view filtrando exatamente pelo dia e turno atuais
  HTTPClient http;
  String endpoint = String(SUPABASE_URL) + "/rest/v1/vw_totem_ativo?dia_semana=eq." + String(diaSemana) + "&turno=eq." + turnoSlug + "&select=*";

  Serial.println("Consultando cardapio: " + endpoint);
  http.begin(endpoint);

  // Adiciona os dois cabeçalhos obrigatórios da API REST do Supabase
  http.addHeader("apikey", SUPABASE_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_KEY);

  // Executa o GET e verifica se o servidor respondeu HTTP 200 (OK)
  int httpCode = http.GET();
  if (httpCode == 200) {
    String payload = http.getString(); // Recebe o texto JSON bruto do servidor

    // Converte o texto JSON em uma estrutura navegável usando ArduinoJson v7
    JsonDocument doc;
    DeserializationError error = deserializeJson(doc, payload);

    // Verifica se o JSON é válido e se retornou pelo menos 1 linha (doc.size() > 0)
    if (!error && doc.size() > 0) {
      int novoId = doc[0]["cardapio_id"];
      String novoTurno = doc[0]["turno_label"].as<String>();
      String novoPrato = doc[0]["nome_prato"].as<String>();
      String novoLink = doc[0]["link_avaliacao"].as<String>();

      // Só redesenha o display e o QR Code se alguma informação tiver mudado no banco
      bool mudou = (novoId != cardapioIdAtivo) || (novoPrato != pratoAtivoNome) || (novoLink != urlAvaliacaoAtiva);

      cardapioIdAtivo = novoId;
      turnoAtivoLabel = novoTurno;
      pratoAtivoNome = novoPrato;
      urlAvaliacaoAtiva = novoLink;

      if (mudou) {
        desenharCabecalho();
        desenhaQrCode(urlAvaliacaoAtiva.c_str());
      }

      Serial.printf("Cardapio ativo -> ID: %d | %s | %s\n", cardapioIdAtivo, turnoAtivoLabel.c_str(), pratoAtivoNome.c_str());
    }
  } else {
    Serial.printf("Erro HTTP ao buscar cardapio: %d\n", httpCode);
  }

  // Libera a conexão HTTP para devolver memória RAM ao ESP32
  http.end();
}

void enviarAvaliacaoSupabase(const char* tipoAvaliacao) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Sem Wi-Fi: avaliacao salva apenas localmente.");
    return;
  }

  HTTPClient http;
  // Endpoint da tabela 'votos' na API REST do Supabase
  String endpoint = String(SUPABASE_URL) + "/rest/v1/votos";

  http.begin(endpoint);

  // Cabeçalhos obrigatórios para envio de JSON no Supabase
  http.addHeader("Content-Type", "application/json");
  http.addHeader("apikey", SUPABASE_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_KEY);
  http.addHeader("Prefer", "return=minimal"); // Evita resposta JSON desnecessária (retorna só HTTP 201)

  // Monta o payload JSON ligando a avaliação ao cardapio_id carregado no setup()
  String jsonBody = "{\"cardapio_id\":" + String(cardapioIdAtivo) + ",\"tipo\":\"" + String(tipoAvaliacao) + "\"}";

  // Dispara o POST e verifica se retornou 201 (Created)
  int httpCode = http.POST(jsonBody);
  if (httpCode == 201) {
    Serial.printf("Avaliacao '%s' enviada com sucesso (cardapio_id=%d)!\n", tipoAvaliacao, cardapioIdAtivo);
  } else {
    Serial.printf("Erro HTTP %d ao enviar avaliacao: %s\n", httpCode, http.getString().c_str());
  }

  // Libera os recursos da conexão HTTP
  http.end();
}

void setup() {
  tft.begin();
  tft.setRotation(0);
  tft.fillScreen(ILI9341_BLACK);
  desenharCabecalho();
  atualizarCreditos();

  desenhaQrCode(URL_AVALIACAO);

  Serial.begin(115200); // Inicia a comunicação serial com o computador na velocidade de 115.200 bits por segundo
  pinMode(PIN_BOTAO_POSITIVO, INPUT_PULLUP); // INPUT_PULLUP garante que o botão não "clique" sozinho com interferências eletromagnéticas, considerando somente HIGH ou LOW
  pinMode(PIN_BOTAO_NEUTRO, INPUT_PULLUP);
  pinMode(PIN_BOTAO_NEGATIVO, INPUT_PULLUP);

  pinMode(PIN_CLK, INPUT_PULLUP);
  pinMode(PIN_DT, INPUT_PULLUP);

  // attachInterruptArg: pausa o código principal e executa uma função de imediato quando ocorre uma mudança de estado no pino
  attachInterruptArg(digitalPinToInterrupt(PIN_BOTAO_POSITIVO), precionarBotao, (void*)&avaPositiva, FALLING); // FALLING dispara o evento assim que o botão é preciosado. HIGH -> LOW
  attachInterruptArg(digitalPinToInterrupt(PIN_BOTAO_NEUTRO), precionarBotao, (void*)&avaNeutra, FALLING);
  attachInterruptArg(digitalPinToInterrupt(PIN_BOTAO_NEGATIVO), precionarBotao, (void*)&avaNegativa, FALLING);

  attachInterrupt(digitalPinToInterrupt(PIN_CLK), aoGirarEncoder, FALLING);


  // Conexão wifi
  Serial.print("Conectando ao Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  
  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }
  WiFi.setSleep(false); // Mantém o rádio Wi-Fi ativo sem cortes durante o handshake HTTPS
  
  Serial.println("\nWi-Fi conectado!");
  Serial.print("IP local: ");
  Serial.println(WiFi.localIP());


  // Inicia a sincronização com servidores NTP:
  // Parâmetro 1 (-3 * 3600): deslocamento do fuso horário em segundos (UTC-3 = Natal/Fortaleza)
  // Parâmetro 2 (0): deslocamento do horário de verão em segundos (0 = desativado no Brasil)
  // Parâmetros 3 e 4: servidores NTP mundial e brasileiro
  configTime(-3 * 3600, 0, "pool.ntp.org", "a.st1.ntp.br");

  // Aguarda até o NTP responder (máximo 5 segundos) para não consultar o dia errado
  struct tm timeinfo;
  int tentativasNtp = 0;
  while (!getLocalTime(&timeinfo) && tentativasNtp < 10) {
    delay(500);
    tentativasNtp++;
  }

  // Teste rápido no Serial Monitor para confirmar que a placa descobriu o dia e o turno certos
  int diaTeste = 0;
  String turnoTeste = "";
  preencheDiaETurnotual(diaTeste, turnoTeste);
  Serial.printf("Data/Hora sincronizada -> Dia da semana: %d | Turno atual: %s\n", diaTeste, turnoTeste.c_str());

  // requisita o cardapio atual
  buscarCardapioAtivo();
}




void loop() {
  static int numAvaliacoes_antigo = -1; 
  static int dadosCatraca_antigo  = -1; // teste

  int numAvaliacoes = (avaPositiva + avaNeutra + avaNegativa);
  int dadosCatraca = avaliacoesPendentes; // teste (passosEncoder + avaliacoesPendentes)

  if(avaliacoesPendentes > 0 && millis() - ultimoTempoCredito >= 20000){
    avaliacoesPendentes = 0; 
  }

  if(numAvaliacoes != numAvaliacoes_antigo || dadosCatraca_antigo != dadosCatraca){

    if(numAvaliacoes > numAvaliacoes_antigo && numAvaliacoes_antigo != -1){
      mostrarConfirmacao();
    }

    numAvaliacoes_antigo = numAvaliacoes;
    dadosCatraca_antigo = dadosCatraca;

    atualizarCreditos();

    // Verifica alterações em 'ultimaAvaliacaoPendente' e faz o envio do voto
    if (ultimaAvaliacaoPendente != '\0') {
      char avaliacao = ultimaAvaliacaoPendente; // Copia o valor para uma variável local
      ultimaAvaliacaoPendente = '\0';           // Limpa a flag imediatamente para não enviar duplicado

      if (avaliacao == 'P') enviarAvaliacaoSupabase("positivo");
      else if (avaliacao == 'N') enviarAvaliacaoSupabase("neutro");
      else if (avaliacao == 'X') enviarAvaliacaoSupabase("negativo");
    }

    Serial.print("===================================== \r\n");
    Serial.printf("Créditos: %d \r\n", avaliacoesPendentes);
    Serial.printf("Passos Encoder: %d \r\n", passosEncoder);
    Serial.printf("\nAvaliações positivas: %d \r\n", avaPositiva);
    Serial.printf("Avaliações neutras: %d \r\n", avaNeutra);
    Serial.printf("Avaliações negativas %d \r\n", avaNegativa);
    Serial.print("===================================== \r\n\n");
  }

  if(tentouSemCredito){
    tentouSemCredito = false;
    mostraAviso();
  }

  if (avisoAtivo && (millis() - tempoAviso >= 2000)) {
    limparAviso();
  }

  delay(10);
}