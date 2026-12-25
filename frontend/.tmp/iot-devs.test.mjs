// src/pages/iot/wokwiPins.ts
var WOKWI_PINS = {
  "7segment": { w: 47.42, h: 83.14, pins: {
    "COM.1": [23.72, 71.82],
    "COM.2": [23.72, 3.78],
    "A": [33.32, 3.78],
    "B": [42.92, 3.78],
    "C": [33.32, 71.82],
    "D": [14.12, 71.82],
    "E": [4.52, 71.82],
    "F": [14.12, 3.78],
    "G": [4.52, 3.78],
    "DP": [42.92, 71.82]
  } },
  "analog-joystick": { w: 102.8, h: 120.19, pins: {
    "VCC": [33, 115.8],
    "VERT": [42.6, 115.8],
    "HORZ": [52.2, 115.8],
    "SEL": [61.8, 115.8],
    "GND": [71.4, 115.8]
  } },
  "arduino-mega": { w: 388, h: 192, pins: {
    "SCL": [90, 9],
    "SDA": [100, 9],
    "AREF": [109, 9],
    "GND.1": [119, 9],
    "13": [129, 9],
    "12": [138, 9],
    "11": [148, 9],
    "10": [157.5, 9],
    "9": [167.5, 9],
    "8": [177, 9],
    "7": [190, 9],
    "6": [200, 9],
    "5": [209.5, 9],
    "4": [219, 9],
    "3": [228.5, 9],
    "2": [238, 9],
    "1": [247.5, 9],
    "0": [257.5, 9],
    "14": [270.5, 9],
    "15": [280, 9],
    "16": [289.5, 9],
    "17": [299, 9],
    "18": [308.5, 9],
    "19": [318.5, 9],
    "20": [328, 9],
    "21": [337.5, 9],
    "5V.1": [361, 8],
    "5V.2": [371, 8],
    "22": [361, 17.5],
    "23": [371, 17.5],
    "24": [361, 27.25],
    "25": [371, 27.25],
    "26": [361, 36.75],
    "27": [371, 36.75],
    "28": [361, 46.25],
    "29": [371, 46.25],
    "30": [361, 56],
    "31": [371, 56],
    "32": [361, 65.5],
    "33": [371, 65.5],
    "34": [361, 75],
    "35": [371, 75],
    "36": [361, 84.5],
    "37": [371, 84.5],
    "38": [361, 94.25],
    "39": [371, 94.25],
    "40": [361, 103.75],
    "41": [371, 103.75],
    "42": [361, 113.5],
    "43": [371, 113.5],
    "44": [361, 123],
    "45": [371, 123],
    "46": [361, 132.75],
    "47": [371, 132.75],
    "48": [361, 142.25],
    "49": [371, 142.25],
    "50": [361, 152],
    "51": [371, 152],
    "52": [361, 161.5],
    "53": [371, 161.5],
    "GND.4": [361, 171.25],
    "GND.5": [371, 171.25],
    "IOREF": [136, 184.5],
    "RESET": [145.5, 184.5],
    "3.3V": [155, 184.5],
    "5V": [164.5, 184.5],
    "GND.2": [174.25, 184.5],
    "GND.3": [183.75, 184.5],
    "VIN": [193.5, 184.5],
    "A0": [208.5, 184.5],
    "A1": [218, 184.5],
    "A2": [227.5, 184.5],
    "A3": [237.25, 184.5],
    "A4": [246.75, 184.5],
    "A5": [256.25, 184.5],
    "A6": [266, 184.5],
    "A7": [275.5, 184.5],
    "A8": [290.25, 184.5],
    "A9": [300, 184.5],
    "A10": [309.5, 184.5],
    "A11": [319.25, 184.5],
    "A12": [328.75, 184.5],
    "A13": [338.5, 184.5],
    "A14": [348, 184.5],
    "A15": [357.75, 184.5]
  } },
  "arduino-nano": { w: 169.69, h: 67.27, pins: {
    "12": [19.7, 4.8],
    "11": [29.3, 4.8],
    "10": [38.9, 4.8],
    "9": [48.5, 4.8],
    "8": [58.1, 4.8],
    "7": [67.7, 4.8],
    "6": [77.3, 4.8],
    "5": [86.9, 4.8],
    "4": [96.5, 4.8],
    "3": [106.1, 4.8],
    "2": [115.7, 4.8],
    "GND.2": [125.3, 4.8],
    "RESET.2": [134.9, 4.8],
    "0": [144.5, 4.8],
    "1": [154.1, 4.8],
    "13": [19.7, 62.4],
    "3.3V": [29.3, 62.4],
    "AREF": [38.9, 62.4],
    "A0": [48.5, 62.4],
    "A1": [58.1, 62.4],
    "A2": [67.7, 62.4],
    "A3": [77.3, 62.4],
    "A4": [86.9, 62.4],
    "A5": [96.5, 62.4],
    "A6": [106.1, 62.4],
    "A7": [115.7, 62.4],
    "5V": [125.3, 62.4],
    "RESET": [134.9, 62.4],
    "GND.1": [144.5, 62.4],
    "VIN": [154.1, 62.4],
    "12.2": [163.7, 43.2],
    "5V.2": [154.1, 43.2],
    "13.2": [163.7, 33.6],
    "11.2": [154.1, 33.6],
    "RESET.3": [163.7, 24],
    "GND.3": [154.1, 24]
  } },
  "arduino-uno": { w: 274.31, h: 201.59, pins: {
    "A5.2": [87, 9],
    "A4.2": [97, 9],
    "AREF": [106, 9],
    "GND.1": [115.5, 9],
    "13": [125, 9],
    "12": [134.5, 9],
    "11": [144, 9],
    "10": [153.5, 9],
    "9": [163, 9],
    "8": [173, 9],
    "7": [189, 9],
    "6": [198.5, 9],
    "5": [208, 9],
    "4": [217.5, 9],
    "3": [227, 9],
    "2": [236.5, 9],
    "1": [246, 9],
    "0": [255.5, 9],
    "IOREF": [131, 191.5],
    "RESET": [140.5, 191.5],
    "3.3V": [150, 191.5],
    "5V": [160, 191.5],
    "GND.2": [169.5, 191.5],
    "GND.3": [179, 191.5],
    "VIN": [188.5, 191.5],
    "A0": [208, 191.5],
    "A1": [217.5, 191.5],
    "A2": [227, 191.5],
    "A3": [236.5, 191.5],
    "A4": [246, 191.5],
    "A5": [255.5, 191.5]
  } },
  "biaxial-stepper": { w: 211.64, h: 255.11, pins: {
    "A1-": [45, 109.24],
    "A1+": [45, 118.84],
    "B1+": [45, 128.44],
    "B1-": [45, 138.05],
    "A2-": [45, 147.65],
    "A2+": [45, 157.25],
    "B2+": [45, 166.85],
    "B2-": [45, 176.45]
  } },
  "big-sound-sensor": { w: 140.05, h: 50.44, pins: {
    "AOUT": [0, 11],
    "GND": [0, 20.5],
    "VCC": [0, 30.5],
    "DOUT": [0, 40.5]
  } },
  "buzzer": { w: 12, h: 12, pins: {
    "1": [27, 84],
    "2": [37, 84]
  } },
  "dht22": { w: 57.06, h: 116.72, pins: {
    "VCC": [15, 114.9],
    "SDA": [24.5, 114.9],
    "NC": [34.1, 114.9],
    "GND": [43.8, 114.9]
  } },
  "dip-switch-8": { w: 82.86, h: 55.34, pins: {
    "1a": [8.1, 51.3],
    "2a": [17.7, 51.3],
    "3a": [27.3, 51.3],
    "4a": [36.9, 51.3],
    "5a": [46.5, 51.3],
    "6a": [56.1, 51.3],
    "7a": [65.7, 51.3],
    "8a": [75.3, 51.3],
    "8b": [75.3, 3],
    "7b": [65.7, 3],
    "6b": [56.1, 3],
    "5b": [46.5, 3],
    "4b": [36.9, 3],
    "3b": [27.3, 3],
    "2b": [17.7, 3],
    "1b": [8.1, 3]
  } },
  "ds1307": { w: 97.5, h: 83.94, pins: {
    "GND": [9.5, 15],
    "5V": [9.5, 25],
    "SDA": [9.5, 34.5],
    "SCL": [9.5, 44],
    "SQW": [9.5, 54]
  } },
  "esp32-devkit-v1": { w: 106.58, h: 204.28, pins: {
    "VIN": [5, 158.5],
    "GND.2": [5, 149],
    "D13": [5, 139.5],
    "D12": [5, 130.4],
    "D14": [5, 120],
    "D27": [5, 110.8],
    "D26": [5, 101],
    "D25": [5, 91.3],
    "D33": [5, 81.7],
    "D32": [5, 72.2],
    "D35": [5, 62.9],
    "D34": [5, 53.1],
    "VN": [5, 44],
    "VP": [5, 34],
    "EN": [5, 24],
    "3V3": [101.3, 158.5],
    "GND.1": [101.3, 149],
    "D15": [101.3, 139.5],
    "D2": [101.3, 130.4],
    "D4": [101.3, 120],
    "RX2": [101.3, 110.8],
    "TX2": [101.3, 101],
    "D5": [101.3, 91.3],
    "D18": [101.3, 81.7],
    "D19": [101.3, 72.2],
    "D21": [101.3, 62.9],
    "RX0": [101.3, 53.1],
    "TX0": [101.3, 44],
    "D22": [101.3, 34],
    "D23": [101.3, 24]
  } },
  "flame-sensor": { w: 199.94, h: 61.47, pins: {
    "VCC": [199, 14.6],
    "GND": [199, 24.3],
    "DOUT": [199, 34],
    "AOUT": [199, 43.7]
  } },
  "franzininho": { w: 241.88, h: 113.38, pins: {
    "GND.1": [218.5, 23.3],
    "VCC.1": [218.5, 32.9],
    "PB4": [218.5, 42.5],
    "PB5": [218.5, 52.2],
    "PB3": [218.5, 61.7],
    "PB2": [218.5, 71.2],
    "PB1": [218.5, 80.9],
    "PB0": [218.5, 90.5],
    "VIN": [132.7, 8.1],
    "GND.2": [142.9, 8.1],
    "VCC.2": [153, 8.1]
  } },
  "gas-sensor": { w: 136.94, h: 62.8, pins: {
    "AOUT": [137, 16.5],
    "DOUT": [137, 26.4],
    "GND": [137, 36.5],
    "VCC": [137, 46.2]
  } },
  "hc-sr04": { w: 170.08, h: 94.48, pins: {
    "VCC": [71.3, 94.5],
    "TRIG": [81.3, 94.5],
    "ECHO": [91.3, 94.5],
    "GND": [101.3, 94.5]
  } },
  "heart-beat-sensor": { w: 88.44, h: 79.14, pins: {
    "GND": [87, 17.8],
    "VCC": [87, 27.5],
    "OUT": [87, 37.5]
  } },
  "hx711": { w: 219.2, h: 162.52, pins: {
    "VCC": [7, 55],
    "DT": [7, 36.3],
    "SCK": [7, 46.2],
    "GND": [7, 26.5]
  } },
  "ili9341": { w: 175.73, h: 293.28, pins: {
    "VCC": [48.3, 287.2],
    "GND": [57.9, 287.2],
    "CS": [67.5, 287.2],
    "RST": [77.1, 287.2],
    "D/C": [86.7, 287.2],
    "MOSI": [96.31, 287.2],
    "SCK": [105.91, 287.2],
    "LED": [115.51, 287.2],
    "MISO": [125.11, 287.2]
  } },
  "ir-receiver": { w: 61.14, h: 88.75, pins: {
    "GND": [20.98, 87.75],
    "VCC": [30.58, 87.75],
    "DAT": [40.18, 87.75]
  } },
  "ir-remote": { w: 151.17, h: 316.16, pins: {} },
  "ks2e-m-dc5": { w: 79.36, h: 37.78, pins: {
    "NO2": [5.5, 5.1],
    "NC2": [25, 5.1],
    "P2": [45, 5.1],
    "COIL2": [74, 5.1],
    "NO1": [5.5, 32.7],
    "NC1": [25, 32.7],
    "P1": [45, 32.7],
    "COIL1": [74, 32.7]
  } },
  "ky-040": { w: 116.45, h: 70.41, pins: {
    "CLK": [116, 7.9],
    "DT": [116, 17.4],
    "SW": [116, 27],
    "VCC": [116, 36.3],
    "GND": [116, 45.5]
  } },
  "lcd1602": { w: 302.36, h: 136.06, pins: {
    "VSS": [32, 130.97],
    "VDD": [41.5, 130.97],
    "V0": [51.5, 130.97],
    "RS": [60.5, 130.97],
    "RW": [70.5, 130.97],
    "E": [80, 130.97],
    "D0": [89.5, 130.97],
    "D1": [99.5, 130.97],
    "D2": [109, 130.97],
    "D3": [118.5, 130.97],
    "D4": [128, 130.97],
    "D5": [137.5, 130.97],
    "D6": [147, 130.97],
    "D7": [156.5, 130.97],
    "A": [166.5, 130.97],
    "K": [176, 130.97]
  } },
  "lcd2004": { w: 355.45, h: 179.52, pins: {
    "VSS": [32, 174.44],
    "VDD": [41.5, 174.44],
    "V0": [51.5, 174.44],
    "RS": [60.5, 174.44],
    "RW": [70.5, 174.44],
    "E": [80, 174.44],
    "D0": [89.5, 174.44],
    "D1": [99.5, 174.44],
    "D2": [109, 174.44],
    "D3": [118.5, 174.44],
    "D4": [128, 174.44],
    "D5": [137.5, 174.44],
    "D6": [147, 174.44],
    "D7": [156.5, 174.44],
    "A": [166.5, 174.44],
    "K": [176, 174.44]
  } },
  "led": { w: 40, h: 50, pins: {
    "A": [25, 42],
    "C": [15, 42]
  } },
  "led-bar-graph": { w: 38.17, h: 96.38, pins: {
    "A1": [4.8, 4.8],
    "A2": [4.8, 14.4],
    "A3": [4.8, 24],
    "A4": [4.8, 33.6],
    "A5": [4.8, 43.21],
    "A6": [4.8, 52.81],
    "A7": [4.8, 62.41],
    "A8": [4.8, 72.01],
    "A9": [4.8, 81.61],
    "A10": [4.8, 91.21],
    "C1": [33.38, 4.8],
    "C2": [33.38, 14.4],
    "C3": [33.38, 24],
    "C4": [33.38, 33.6],
    "C5": [33.38, 43.21],
    "C6": [33.38, 52.81],
    "C7": [33.38, 62.41],
    "C8": [33.38, 72.01],
    "C9": [33.38, 81.61],
    "C10": [33.38, 91.21]
  } },
  "led-ring": { w: 141.59, h: 152.94, pins: {
    "GND": [56.41, 152.96],
    "VCC": [66.01, 152.96],
    "DIN": [75.61, 152.96],
    "DOUT": [85.21, 152.96]
  } },
  "membrane-keypad": { w: 265.83, h: 287.23, pins: {
    "R1": [100, 338],
    "R2": [110, 338],
    "R3": [119.5, 338],
    "R4": [129, 338],
    "C1": [138.5, 338],
    "C2": [148, 338],
    "C3": [157.75, 338],
    "C4": [167.5, 338]
  } },
  "microsd-card": { w: 81.63, h: 77.09, pins: {
    "CD": [76.73, 9.37],
    "DO": [76.73, 18.86],
    "GND": [76.73, 28.46],
    "SCK": [76.73, 38.18],
    "VCC": [76.73, 47.63],
    "DI": [76.73, 57.46],
    "CS": [76.73, 66.91]
  } },
  "mpu6050": { w: 81.63, h: 61.22, pins: {
    "INT": [7.28, 5.78],
    "AD0": [16.9, 5.78],
    "XCL": [26.4, 5.78],
    "XDA": [36, 5.78],
    "SDA": [45.6, 5.78],
    "SCL": [55.2, 5.78],
    "GND": [64.8, 5.78],
    "VCC": [74.4, 5.78]
  } },
  "nano-rp2040-connect": { w: 168.45, h: 67.86, pins: {
    "D12": [20.1, 1],
    "D11": [29.8, 1],
    "D10": [39.3, 1],
    "D9": [48.9, 1],
    "D8": [58.5, 1],
    "D7": [68.1, 1],
    "D6": [77.7, 1],
    "D5": [87.3, 1],
    "D4": [96.9, 1],
    "D3": [106.5, 1],
    "D2": [116.1, 1],
    "GND.1": [125.2, 1],
    "RESET": [135.3, 1],
    "RX": [153.9, 1],
    "TX": [144.5, 1],
    "D13": [20.1, 67.5],
    "3.3V": [29.7, 67.5],
    "AREF": [39.3, 67.5],
    "A0": [48.8, 67.5],
    "A1": [58.5, 67.5],
    "A2": [68, 67.5],
    "A3": [77.6, 67.5],
    "A4": [87.3, 67.5],
    "A5": [96.9, 67.5],
    "A6": [106.5, 67.5],
    "A7": [116.1, 67.5],
    "5V": [125.5, 67.5],
    "RESET.2": [134.9, 67.5],
    "GND.2": [145.3, 67.5],
    "VIN": [154.1, 67.5]
  } },
  "neopixel": { w: 21.39, h: 18.89, pins: {
    "VDD": [1, 3.5],
    "DOUT": [1, 14],
    "VSS": [21, 14],
    "DIN": [21, 3.5]
  } },
  "neopixel-matrix": { w: 197.58, h: 177.63, pins: {
    "GND": [86.3, 181.44],
    "VCC": [95.9, 181.44],
    "DIN": [105.5, 181.44],
    "DOUT": [115.1, 181.44]
  } },
  "ntc-temperature-sensor": { w: 135.39, h: 71.8, pins: {
    "GND": [135, 26.2],
    "VCC": [135, 35.8],
    "OUT": [135, 45.5]
  } },
  "photoresistor-sensor": { w: 173.66, h: 61.47, pins: {
    "VCC": [172, 16],
    "GND": [172, 26],
    "DO": [172, 35.8],
    "AO": [172, 45.5]
  } },
  "pir-motion-sensor": { w: 90.7, h: 92.39, pins: {
    "VCC": [36.18, 92],
    "OUT": [45.92, 92],
    "GND": [55.64, 92]
  } },
  "potentiometer": { w: 75.58, h: 75.58, pins: {
    "GND": [29, 68.5],
    "SIG": [39, 68.5],
    "VCC": [49, 68.5]
  } },
  "pushbutton": { w: 67.28, h: 45.34, pins: {
    "1.l": [0, 13],
    "2.l": [0, 32],
    "1.r": [67, 13],
    "2.r": [67, 32]
  } },
  "pushbutton-6mm": { w: 28.02, h: 22.67, pins: {
    "1.l": [0, 2.2],
    "2.l": [0, 21],
    "1.r": [28, 2.2],
    "2.r": [28, 21]
  } },
  "resistor": { w: 59.13, h: 11.33, pins: {
    "1": [0, 5.65],
    "2": [58.8, 5.65]
  } },
  "rgb-led": { w: 42.13, h: 72.58, pins: {
    "R": [8.5, 44],
    "COM": [18, 54],
    "G": [26.4, 44],
    "B": [35.7, 44]
  } },
  "rotary-dialer": { w: 266, h: 286, pins: {
    "GND": [122, 286],
    "DIAL": [131.6, 286],
    "PULSE": [141.2, 286]
  } },
  "servo": { w: 170.08, h: 119.53, pins: {
    "GND": [0, 50],
    "V+": [0, 59.5],
    "PWM": [0, 69]
  } },
  "slide-potentiometer": { w: 207.86, h: 109.59, pins: {
    "VCC": [1, 43],
    "SIG": [1, 63],
    "GND": [207, 43]
  } },
  "slide-switch": { w: 32.13, h: 34.88, pins: {
    "1": [6.5, 34],
    "2": [16, 34],
    "3": [25.5, 34]
  } },
  "small-sound-sensor": { w: 133.08, h: 50.44, pins: {
    "AOUT": [0, 11],
    "GND": [0, 20.5],
    "VCC": [0, 30.5],
    "DOUT": [0, 40.5]
  } },
  "ssd1306": { w: 150, h: 116, pins: {
    "DATA": [36.5, 12.5],
    "CLK": [45.5, 12.5],
    "DC": [54.5, 12.5],
    "RST": [64.5, 12.5],
    "CS": [74.5, 12.5],
    "3V3": [83.5, 12.5],
    "VIN": [93.5, 12.5],
    "GND": [103.5, 12]
  } },
  "stepper-motor": { w: 220.34, h: 235.45, pins: {
    "A-": [95.12, 235.49],
    "A+": [104.72, 235.49],
    "B+": [114.32, 235.49],
    "B-": [123.93, 235.49]
  } },
  "tilt-switch": { w: 88.44, h: 55.55, pins: {
    "GND": [88, 18],
    "VCC": [88, 27.8],
    "OUT": [88, 37.5]
  } }
};

// src/pages/iot/wokwiMap.ts
function wokwiPin(el, name) {
  const p = WOKWI_PINS[el]?.pins[name];
  return p ? [p[0], p[1]] : void 0;
}
var on = (c, pinId) => c.running ? c.lvl(pinId) === 1 : false;
var pwmLvl = (c, pinId) => {
  const pw = c.pwm(pinId);
  return pw ? pw.duty : on(c, pinId) ? 1 : 0;
};
function ledLit(c) {
  const st = c.elec?.ledState?.get(`${c.part.id}:A`);
  if (st) {
    const i = c.elec?.elemI?.get(`${c.part.id}:A`) ?? 0;
    return { value: st !== "off", brightness: Math.min(1, Math.max(0.12, i / 10)), burn: st === "burn" };
  }
  return { value: on(c, "A") && c.lvl("K") === 0, brightness: 1, burn: false };
}
function commonOk(c, pinId, anode) {
  if (c.wired && !c.wired(pinId)) return false;
  const l = c.lvl(pinId);
  return anode ? l !== 0 : l !== 1;
}
function segLit(c, seg, com) {
  const anode = c.part.props.common === "anode";
  if (!c.running || !commonOk(c, com, anode)) return false;
  const l = c.lvl(seg);
  return anode ? l === 0 : l === 1;
}
function segValues(c, ids, com = "COM") {
  return ids.map((id) => segLit(c, id, com) ? 1 : 0);
}
function wsRgb(v) {
  return { r: (v >> 16 & 255) / 255, g: (v >> 8 & 255) / 255, b: (v & 255) / 255 };
}
function ssdImageData(hex2) {
  if (hex2.length < 2048) return null;
  const img = new ImageData(128, 64);
  for (let i = 0; i < 1024; i++) {
    const b = parseInt(hex2.slice(i * 2, i * 2 + 2), 16);
    if (!b) continue;
    const col = i % 128, page = i / 128 | 0;
    for (let bit = 0; bit < 8; bit++) {
      if (!(b >> bit & 1)) continue;
      const o = ((page * 8 + bit) * 128 + col) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = 255;
    }
  }
  return img;
}
function tftImageData(hex2, w, h) {
  if (hex2.length < w * h * 4) return null;
  const img = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = parseInt(hex2.slice(i * 4, i * 4 + 4), 16);
    const o = i * 4;
    img.data[o] = (v >> 11 & 31) << 3;
    img.data[o + 1] = (v >> 5 & 63) << 2;
    img.data[o + 2] = (v & 31) << 3;
    img.data[o + 3] = 255;
  }
  return img;
}
function lcdChars(d) {
  const t2 = d;
  if (!t2 || t2.l0 == null && t2.l1 == null) return void 0;
  const row = (h) => {
    const a = [];
    for (let i = 0; i < 16; i++) {
      const c = h && i * 2 + 1 < h.length ? parseInt(h.slice(i * 2, i * 2 + 2), 16) : 32;
      a.push(c > 0 && c < 128 ? c : c >= 128 ? c : 32);
    }
    return a;
  };
  return [...row(t2.l0), ...row(t2.l1)];
}
var MQ_PINS = { VCC: "VCC", GND: "GND", A0: "AOUT", D0: "DOUT" };
var GAS_ATTRS = (c) => ({ ledPower: on(c, "VCC"), ledD0: on(c, "D0") });
var SENSOR_ATTRS = (c) => ({ ledPower: on(c, "VCC"), ledSignal: on(c, "D0") });
var WOKWI_MAP = {
  // ---------- Board ----------
  "esp32-devkit": {
    el: "esp32-devkit-v1",
    w: 106.58,
    h: 204.28,
    pins: {
      EN: "EN",
      VP: "VP",
      VN: "VN",
      GPIO34: "D34",
      GPIO35: "D35",
      GPIO32: "D32",
      GPIO33: "D33",
      GPIO25: "D25",
      GPIO26: "D26",
      GPIO27: "D27",
      GPIO14: "D14",
      GPIO12: "D12",
      GPIO13: "D13",
      GND2: "GND.2",
      VIN: "VIN",
      GPIO23: "D23",
      GPIO22: "D22",
      TX0: "TX0",
      RX0: "RX0",
      GPIO21: "D21",
      GPIO19: "D19",
      GPIO18: "D18",
      GPIO5: "D5",
      GPIO17: "TX2",
      GPIO16: "RX2",
      GPIO4: "D4",
      GPIO2: "D2",
      GPIO15: "D15",
      GND3: "GND.1",
      "3V3": "3V3"
    },
    // led1 = LED xanh GPIO2 onboard của ESP32 DevKit V1
    attrs: (c) => ({ ledPower: c.running, led1: c.pinState(2) === 1 })
  },
  "arduino-uno": {
    el: "arduino-uno",
    w: 274.31,
    h: 201.59,
    pins: {
      "A5\xB7SCL": "A5.2",
      "A4\xB7SDA": "A4.2",
      AREF: "AREF",
      GND: "GND.2",
      "5V": "5V",
      D13: "13",
      D12: "12",
      "D11~": "11",
      "D10~": "10",
      "D9~": "9",
      D8: "8",
      D7: "7",
      "D6~": "6",
      "D5~": "5",
      D4: "4",
      "D3~": "3",
      D2: "2",
      "D1\xB7TX": "1",
      "D0\xB7RX": "0",
      A0: "A0",
      A1: "A1",
      A2: "A2",
      A3: "A3"
    },
    attrs: (c) => ({
      ledPower: c.running,
      led13: c.pinState(13) === 1,
      ledTX: c.pinState(1) === 1,
      ledRX: c.pinState(0) === 1
    })
  },
  "arduino-nano": {
    el: "arduino-nano",
    w: 169.69,
    h: 67.27,
    pins: {
      TX1: "1",
      RX0: "0",
      RST: "RESET",
      GND: "GND.1",
      D2: "2",
      D3: "3",
      D4: "4",
      D5: "5",
      D6: "6",
      D7: "7",
      D8: "8",
      D9: "9",
      D10: "10",
      D11: "11",
      D12: "12",
      D13: "13",
      "3V3": "3.3V",
      AREF: "AREF",
      A0: "A0",
      A1: "A1",
      A2: "A2",
      A3: "A3",
      A4: "A4",
      A5: "A5",
      A6: "A6",
      A7: "A7",
      "5V": "5V",
      RST2: "RESET.2",
      GND2: "GND.2",
      VIN: "VIN"
    },
    attrs: (c) => ({
      ledPower: c.running,
      led13: c.pinState(13) === 1,
      ledTX: c.pinState(1) === 1,
      ledRX: c.pinState(0) === 1
    })
  },
  // ---------- Quang ----------
  led: {
    el: "led",
    w: 40,
    h: 50,
    pins: { A: "A", K: "C" },
    attrs: (c) => {
      const l = ledLit(c);
      const color = String(c.part.props.color ?? "red");
      return {
        color: color === "ir" ? "white" : color,
        value: l.value,
        brightness: l.brightness,
        label: l.burn ? "CH\xC1Y" : ""
      };
    }
  },
  "rgb-led": {
    el: "rgb-led",
    w: 42.13,
    h: 72.58,
    pins: { R: "R", G: "G", B: "B", C: "COM" },
    // catot chung: chân C phải được nối và không ở mức cao thì các kênh mới có dòng
    attrs: (c) => {
      const g = commonOk(c, "C", false) ? 1 : 0;
      return { ledRed: pwmLvl(c, "R") * g, ledGreen: pwmLvl(c, "G") * g, ledBlue: pwmLvl(c, "B") * g };
    }
  },
  seg7: {
    el: "7segment",
    w: 47.42,
    h: 83.14,
    pins: { F: "F", G: "G", A: "A", B: "B", E: "E", D: "D", COM: "COM.1", C: "C" },
    attrs: (c) => ({ digits: 1, values: segValues(c, ["A", "B", "C", "D", "E", "F", "G"]) })
  },
  "seg7-4": {
    el: "7segment",
    w: 189.72,
    h: 83.14,
    pins: { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F", G: "G", DP: "DP", D1: "DIG1", D2: "DIG2", D3: "DIG3", D4: "DIG4" },
    attrs: (c) => {
      const segs = ["A", "B", "C", "D", "E", "F", "G", "DP"];
      const v = [];
      for (let d = 0; d < 4; d++)
        for (const s of segs) v.push(segLit(c, s, `D${d + 1}`) ? 1 : 0);
      return { digits: 4, values: v };
    }
  },
  ws2812: {
    // Wokwi không có strip element — dùng neopixel-matrix 1×N (đúng cách wokwi.com dựng strip)
    el: "neopixel-matrix",
    w: 197.58,
    h: 18.89,
    pins: { VCC: "VCC", DIN: "DIN", GND: "GND", DOUT: "DOUT" },
    attrs: (c) => ({ rows: 1, cols: Math.max(1, Math.min(64, Number(c.part.props.leds ?? 8))) }),
    apply: (el, c) => {
      const cols = c.dev("ws") ?? [];
      const n = Math.max(1, Math.min(64, Number(c.part.props.leds ?? 8)));
      const e = el;
      e.reset?.();
      for (let i = 0; i < n; i++) {
        const v = cols[i];
        if (v) e.setPixel?.(0, i, wsRgb(v));
      }
    }
  },
  "led-bar": {
    el: "led-bar-graph",
    w: 38.17,
    h: 96.38,
    pins: Object.fromEntries([
      ...Array.from({ length: 10 }, (_, i) => [`A${i + 1}`, `A${i + 1}`]),
      ...Array.from({ length: 10 }, (_, i) => [`K${i + 1}`, `C${i + 1}`])
    ]),
    // cần cả anode cao và catot thấp; có kết quả giải mạch thì dùng dòng thật (LED sáng khi có dòng)
    attrs: (c) => ({
      values: Array.from({ length: 10 }, (_, i) => {
        const st = c.elec?.ledState?.get(`${c.part.id}:${i + 1}`);
        if (st) return c.running && st !== "off" ? Math.min(1, Math.max(0.15, (c.elec?.elemI?.get(`${c.part.id}:${i + 1}`) ?? 0) / 10)) : 0;
        return on(c, `A${i + 1}`) && (!c.wired || c.wired(`K${i + 1}`)) && c.lvl(`K${i + 1}`) !== 1 ? 1 : 0;
      })
    })
  },
  "led-ring": {
    el: "led-ring",
    w: 141.59,
    h: 152.94,
    pins: { VCC: "VCC", DIN: "DIN", GND: "GND", DOUT: "DOUT" },
    attrs: () => ({ pixels: 12 }),
    apply: (el, c) => {
      const cols = c.dev("ws") ?? [];
      const e = el;
      e.reset?.();
      for (let i = 0; i < 12; i++) {
        const v = cols[i];
        if (v) e.setPixel?.(i, wsRgb(v));
      }
    }
  },
  "led-matrix-ws": {
    el: "neopixel-matrix",
    w: 197.58,
    h: 177.63,
    pins: { VCC: "VCC", DIN: "DIN", GND: "GND" },
    attrs: () => ({ rows: 8, cols: 8 }),
    apply: (el, c) => {
      const cols = c.dev("ws") ?? [];
      const e = el;
      e.reset?.();
      for (let i = 0; i < 64; i++) {
        const v = cols[i];
        if (v) e.setPixel?.(i >> 3, i & 7, wsRgb(v));
      }
    }
  },
  // ---------- Nhập liệu ----------
  button: {
    el: "pushbutton",
    w: 67.28,
    h: 45.34,
    pins: { 1: "1.l", 2: "2.l" },
    attrs: (c) => ({ pressed: c.down(c.part.id), color: "red", label: String(c.part.props.label ?? "") })
  },
  "button-6": {
    el: "pushbutton-6mm",
    w: 28.02,
    h: 22.67,
    pins: { 1: "1.l", 2: "2.l" },
    attrs: (c) => ({ pressed: c.down(c.part.id), color: String(c.part.props.color ?? "red"), label: String(c.part.props.label ?? "") })
  },
  "slide-switch": {
    el: "slide-switch",
    w: 32.13,
    h: 34.88,
    pins: { L: "1", C: "2", R: "3" },
    attrs: (c) => ({ value: Number(c.part.props.pos ?? 0) })
  },
  "slide-pot": {
    el: "slide-potentiometer",
    w: 207.86,
    h: 109.59,
    pins: { 1: "VCC", W: "SIG", 3: "GND" },
    attrs: (c) => ({ value: Number(c.part.props.value ?? 50), min: 0, max: 100 })
  },
  pot: {
    el: "potentiometer",
    w: 75.58,
    h: 75.58,
    pins: { 1: "GND", W: "SIG", 3: "VCC" },
    attrs: (c) => ({ value: Number(c.part.props.value ?? 50), min: 0, max: 100 })
  },
  resistor: {
    el: "resistor",
    w: 59.13,
    h: 11.33,
    pins: { 1: "1", 2: "2" },
    attrs: (c) => ({ value: String(c.part.props.ohms ?? 330) })
  },
  keypad: {
    el: "membrane-keypad",
    w: 265.83,
    h: 287.23,
    pins: { R1: "R1", R2: "R2", R3: "R3", R4: "R4", C1: "C1", C2: "C2", C3: "C3", C4: "C4" },
    attrs: () => ({ columns: "4" })
  },
  "keypad-3x4": {
    el: "membrane-keypad",
    w: 209.14,
    h: 287.23,
    pins: { R1: "R1", R2: "R2", R3: "R3", R4: "R4", C1: "C1", C2: "C2", C3: "C3" },
    attrs: () => ({ columns: "3" })
  },
  joystick: {
    el: "analog-joystick",
    w: 102.8,
    h: 120.19,
    pins: { GND: "GND", VCC: "VCC", VRX: "HORZ", VRY: "VERT", SW: "SEL" },
    attrs: (c) => ({
      xValue: Number(c.part.props.x ?? 50) / 100 * 2 - 1,
      yValue: Number(c.part.props.y ?? 50) / 100 * 2 - 1,
      pressed: c.down(`sw:${c.part.id}`)
    })
  },
  rotary: {
    el: "ky-040",
    w: 116.45,
    h: 70.41,
    pins: { GND: "GND", A: "CLK", B: "DT", SW: "SW" },
    attrs: (c) => ({ angle: Number(c.part.props.rot ?? 0) * 15 })
  },
  dip8: {
    el: "dip-switch-8",
    w: 82.86,
    h: 55.34,
    pins: Object.fromEntries([
      ...Array.from({ length: 8 }, (_, i) => [`${i + 1}A`, `${i + 1}a`]),
      ...Array.from({ length: 8 }, (_, i) => [`${i + 1}B`, `${i + 1}b`])
    ]),
    attrs: (c) => {
      const sw = Number(c.part.props.sw ?? 0);
      return { values: Array.from({ length: 8 }, (_, i) => sw >> i & 1) };
    }
  },
  "ir-remote": { el: "ir-remote", w: 151.17, h: 316.16, pins: {} },
  // ---------- Cảm biến ----------
  ultrasonic: {
    el: "hc-sr04",
    w: 170.08,
    h: 94.48,
    pins: { VCC: "VCC", TRIG: "TRIG", ECHO: "ECHO", GND: "GND" }
  },
  pir: {
    el: "pir-motion-sensor",
    w: 90.7,
    h: 92.39,
    pins: { VCC: "VCC", OUT: "OUT", GND: "GND" }
  },
  tilt: {
    el: "tilt-switch",
    w: 88.44,
    h: 55.55,
    pins: { VCC: "VCC", DO: "OUT", GND: "GND" }
  },
  dht22: {
    el: "dht22",
    w: 57.06,
    h: 116.72,
    pins: { VCC: "VCC", DAT: "SDA", GND: "GND" }
  },
  mpu6050: {
    el: "mpu6050",
    w: 81.63,
    h: 61.22,
    pins: { VCC: "VCC", GND: "GND", SCL: "SCL", SDA: "SDA", AD0: "AD0", INT: "INT" },
    attrs: (c) => ({ led1: on(c, "VCC") })
  },
  flame: { el: "flame-sensor", w: 199.94, h: 61.47, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mq2: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq3: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq5: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq7: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq9: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq135: { el: "gas-sensor", w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  sound: { el: "small-sound-sensor", w: 133.08, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mic: { el: "big-sound-sensor", w: 140.05, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mic4466: { el: "big-sound-sensor", w: 140.05, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  pulse: {
    el: "heart-beat-sensor",
    w: 88.44,
    h: 79.14,
    pins: { VCC: "VCC", SIG: "OUT", GND: "GND" }
  },
  "ir-receiver": {
    el: "ir-receiver",
    w: 61.14,
    h: 88.75,
    pins: { VCC: "VCC", OUT: "DAT", GND: "GND" }
  },
  "ir-rx38": {
    el: "ir-receiver",
    w: 61.14,
    h: 88.75,
    pins: { VCC: "VCC", OUT: "DAT", GND: "GND" }
  },
  // ---------- Hiển thị / lưu trữ / driver ----------
  ssd1306: {
    el: "ssd1306",
    w: 150,
    h: 116,
    pins: { GND: "GND", VCC: "VIN", SCL: "CLK", SDA: "DATA" },
    apply: (el, c) => {
      const hex2 = c.dev("disp");
      const img = typeof hex2 === "string" ? ssdImageData(hex2) : null;
      const e = el;
      if (img) {
        e.imageData = img;
        e.redraw?.();
      }
    }
  },
  lcd1602: {
    el: "lcd1602",
    w: 302.36,
    h: 136.06,
    pins: { GND: [4, 32], VCC: [4, 41.5], SDA: [4, 51], SCL: [4, 60.5] },
    attrs: (c) => ({ pins: "i2c", backlight: c.running, characters: lcdChars(c.dev("lcd")) })
  },
  ili9341: {
    el: "ili9341",
    w: 175.73,
    h: 293.28,
    pins: { CS: "CS", DC: "D/C", RES: "RST", MOSI: "MOSI", SCK: "SCK", VCC: "VCC", LED: "LED", MISO: "MISO", GND: "GND" },
    apply: (el, c) => {
      const hex2 = c.dev("tft");
      const cv = el.canvas;
      if (typeof hex2 !== "string" || !cv) return;
      const ctx = cv.getContext("2d");
      const img = tftImageData(hex2, 240, 320);
      if (ctx && img) ctx.putImageData(img, 0, 0);
    }
  },
  microsd: {
    el: "microsd-card",
    w: 81.63,
    h: 77.09,
    pins: { CS: "CS", MOSI: "DI", MISO: "DO", SCK: "SCK", VCC: "VCC", GND: "GND" }
  },
  rtc: {
    el: "ds1307",
    w: 97.5,
    h: 83.94,
    pins: { VCC: "5V", GND: "GND", SCL: "SCL", SDA: "SDA" }
  },
  hx711: {
    el: "hx711",
    w: 219.2,
    h: 162.52,
    pins: { VCC: "VCC", DT: "DT", SCK: "SCK", GND: "GND" }
  },
  // ---------- Cơ điện ----------
  buzzer: {
    el: "buzzer",
    w: 64.3,
    h: 75.6,
    pins: { "+": "1", "\u2212": "2" },
    attrs: (c) => ({ hasSignal: on(c, "+") })
  },
  servo: {
    el: "servo",
    w: 170.08,
    h: 119.53,
    pins: { GND: "GND", VCC: "V+", SIG: "PWM" },
    attrs: (c) => {
      const pw = c.pwm("SIG");
      let angle = on(c, "SIG") ? 40 : c.lvl("SIG") === 0 ? -40 : 0;
      if (pw && pw.freq >= 40 && pw.freq <= 400) {
        const us = pw.duty * (1e6 / pw.freq);
        angle = Math.max(-90, Math.min(90, (us - 544) / 1856 * 180 - 90));
      }
      return { angle };
    }
  },
  "servo-mg996": {
    el: "servo",
    w: 170.08,
    h: 119.53,
    pins: { GND: "GND", VCC: "V+", SIG: "PWM" },
    attrs: (c) => {
      const pw = c.pwm("SIG");
      let angle = on(c, "SIG") ? 40 : c.lvl("SIG") === 0 ? -40 : 0;
      if (pw && pw.freq >= 40 && pw.freq <= 400) {
        const us = pw.duty * (1e6 / pw.freq);
        angle = Math.max(-90, Math.min(90, (us - 544) / 1856 * 180 - 90));
      }
      return { angle, horn: "double" };
    }
  },
  nema17: {
    el: "stepper-motor",
    w: 220.34,
    h: 235.45,
    pins: { AP: "A+", AM: "A-", BP: "B+", BM: "B-" },
    attrs: () => ({ size: 17, units: "\xB0", value: "" })
  }
};
function applyWokwiDef(def) {
  const wd = WOKWI_MAP[def.type];
  if (!wd) return;
  const sx = wd.w / def.w, sy = wd.h / def.h;
  let maxY = wd.h, maxX = wd.w;
  for (const p of def.pins) {
    const m = wd.pins[p.id];
    const xy = m == null ? void 0 : Array.isArray(m) ? m : wokwiPin(wd.el, m);
    if (xy) {
      p.dx = Math.round(xy[0] * 10) / 10;
      p.dy = Math.round(xy[1] * 10) / 10;
    } else {
      p.dx = Math.round(p.dx * sx * 10) / 10;
      p.dy = Math.round(p.dy * sy * 10) / 10;
    }
    if (p.dy > maxY) maxY = p.dy;
    if (p.dx > maxX) maxX = p.dx;
  }
  def.w = Math.ceil(Math.max(wd.w, maxX) + 2);
  def.h = Math.ceil(Math.max(wd.h, maxY) + 6);
  def.s = void 0;
  def.hdr = void 0;
}

// src/pages/iot/breadboard.ts
var BB_P = 9.6;
var BB_STRIPS = 50;
var Y0 = 1.5 * BB_P;
var LETTERS = "abcdefghij";
var letterX = (i) => (i < 5 ? 4.2 + i : 11.2 + (i - 5)) * BB_P;
var RAIL_X = { A: 1.2 * BB_P, B: 2.2 * BB_P, C: 17.2 * BB_P, D: 18.2 * BB_P };
var BB_W = Math.round(19.4 * BB_P * 10) / 10;
var BB_H = Math.round((Y0 * 2 + (BB_STRIPS - 1) * BB_P) * 10) / 10;
var r1 = (n) => Math.round(n * 10) / 10;
var railM = (n) => Math.floor((n - 1) / 5) * 6 + (n - 1) % 5;
function bbHoleXY(id) {
  const c = id[0], n = parseInt(id.slice(1), 10);
  if (!Number.isFinite(n)) return null;
  const li = LETTERS.indexOf(c);
  if (li >= 0) return n >= 1 && n <= BB_STRIPS ? { x: r1(letterX(li)), y: r1(Y0 + (n - 1) * BB_P) } : null;
  if (c in RAIL_X) return n >= 1 && n <= 40 ? { x: r1(RAIL_X[c]), y: r1(Y0 + railM(n) * BB_P) } : null;
  return null;
}
var RAIL_COLS = Object.entries(RAIL_X).map(([k, x]) => ({ k, x }));
var pins = [];
for (let n = 1; n <= BB_STRIPS; n++)
  for (let i = 0; i < 10; i++) {
    const id = LETTERS[i] + n, p = bbHoleXY(id);
    pins.push({ id, label: id, dx: p.x, dy: p.y });
  }
for (const k of Object.keys(RAIL_X))
  for (let n = 1; n <= 40; n++) {
    const id = k + n, p = bbHoleXY(id);
    pins.push({ id, label: `${k === "A" || k === "D" ? "+" : "\u2212"} ${id}`, dx: p.x, dy: p.y });
  }
var BREADBOARD_DEF = {
  type: "breadboard",
  name: "Breadboard 400",
  w: BB_W,
  h: BB_H,
  pins,
  fidelity: "real"
};

// src/pages/iot/iotModel.ts
var UNITS_PER_MM = 22 / 2.54;
var PITCH = 22;
function rowPins(specs, w, y, side, pitch = PITCH) {
  const x0 = w / 2 - (specs.length - 1) * pitch / 2;
  return specs.map(([id, label, role], i) => ({ id, label, dx: Math.round(x0 + i * pitch), dy: Math.round(y), side, role }));
}
function colPins(specs, h, x, side, pitch = PITCH) {
  const y0 = h / 2 - (specs.length - 1) * pitch / 2;
  return specs.map(([id, label, role], i) => ({ id, label, dx: Math.round(x), dy: Math.round(y0 + i * pitch), side, role }));
}
function mod(type, name, nw, nh, s, fidelity, pins2, opt) {
  const w = Math.round(nw * s), h = Math.round(nh * s);
  return { type, name, w, h, s: s === 1 ? void 0 : s, fidelity, pins: pins2(w, h), hdr: opt?.hdr };
}
function dip(type, name, left, right) {
  const n = left.length, w = 66, h = 28 + (n - 1) * PITCH;
  return {
    type,
    name,
    w,
    h,
    fidelity: "real",
    pins: [
      ...left.map(([id, label, role], i) => ({ id, label, dx: 0, dy: 14 + i * PITCH, side: "l", role })),
      ...right.map(([id, label, role], i) => ({ id, label, dx: w, dy: 14 + (n - 1 - i) * PITCH, side: "r", role }))
    ]
  };
}
var ROW = 22;
var BW = 220;
var rowY = (i) => 64 + i * ROW;
var leftIds = [
  ["EN", null, "io"],
  ["VP", 36, "io"],
  ["VN", 39, "io"],
  ["GPIO34", 34, "io"],
  ["GPIO35", 35, "io"],
  ["GPIO32", 32, "io"],
  ["GPIO33", 33, "io"],
  ["GPIO25", 25, "io"],
  ["GPIO26", 26, "io"],
  ["GPIO27", 27, "io"],
  ["GPIO14", 14, "io"],
  ["GPIO12", 12, "io"],
  ["GPIO13", 13, "io"],
  ["GND2", null, "gnd"],
  ["VIN", null, "pwr"]
];
var rightIds = [
  ["GPIO23", 23, "io"],
  ["GPIO22", 22, "io"],
  ["TX0", 1, "io"],
  ["RX0", 3, "io"],
  ["GPIO21", 21, "io"],
  ["GPIO19", 19, "io"],
  ["GPIO18", 18, "io"],
  ["GPIO5", 5, "io"],
  ["GPIO17", 17, "io"],
  ["GPIO16", 16, "io"],
  ["GPIO4", 4, "io"],
  ["GPIO2", 2, "io"],
  ["GPIO15", 15, "io"],
  ["GND3", null, "gnd"],
  ["3V3", null, "pwr"]
];
var esp32Pins = [
  ...leftIds.map(([id, gpio, role], i) => ({ id, label: id, dx: 0, dy: rowY(i), side: "l", gpio: gpio ?? void 0, role })),
  ...rightIds.map(([id, gpio, role], i) => ({ id, label: id, dx: BW, dy: rowY(i), side: "r", gpio: gpio ?? void 0, role }))
];
var UNO_W = 416;
var UNO_H = 594;
var unoRightY = (i) => 168 + i * ROW;
var unoLeftY = (i) => 304 + i * ROW;
var unoRight = [
  ["D0\xB7RX", 0, "io"],
  ["D1\xB7TX", 1, "io"],
  ["D2", 2, "io"],
  ["D3~", 3, "io"],
  ["D4", 4, "io"],
  ["D5~", 5, "io"],
  ["D6~", 6, "io"],
  ["D7", 7, "io"],
  ["D8", 8, "io"],
  ["D9~", 9, "io"],
  ["D10~", 10, "io"],
  ["D11~", 11, "io"],
  ["D12", 12, "io"],
  ["D13", 13, "io"],
  ["AREF", -1, "io"]
];
var unoLeft = [
  ["A0", 14, "io"],
  ["A1", 15, "io"],
  ["A2", 16, "io"],
  ["A3", 17, "io"],
  ["A4\xB7SDA", 18, "io"],
  ["A5\xB7SCL", 19, "io"],
  ["GND", -1, "gnd"],
  ["5V", -1, "pwr"]
];
var unoPins = [
  ...unoLeft.map(([id, gpio, role], i) => ({ id, label: id, dx: 0, dy: unoLeftY(i), side: "l", gpio: gpio >= 0 ? gpio : void 0, role })),
  ...unoRight.map(([id, gpio, role], i) => ({ id, label: id, dx: UNO_W, dy: unoRightY(i), side: "r", gpio: gpio >= 0 ? gpio : void 0, role }))
];
var PART_DEFS = {
  "esp32-devkit": {
    type: "esp32-devkit",
    name: "ESP32 DevKit",
    w: BW,
    h: rowY(14) + 24,
    pins: esp32Pins,
    fidelity: "real"
  },
  "arduino-uno": {
    type: "arduino-uno",
    name: "Arduino Uno (avr8js)",
    w: UNO_W,
    h: UNO_H,
    pins: unoPins,
    fidelity: "real"
  },
  led: mod("led", "LED", 44, 66, 1, "real", () => [
    { id: "A", label: "+", dx: 11, dy: 64, side: "b", role: "io" },
    { id: "K", label: "\u2212", dx: 33, dy: 64, side: "b", role: "io" }
  ]),
  button: mod("button", "N\xFAt b\u1EA5m", 52, 52, 1, "real", () => [
    { id: "1", label: "1", dx: 0, dy: 26, side: "l" },
    { id: "2", label: "2", dx: 52, dy: 26, side: "r" }
  ]),
  // buzzer 12 mm, chân cách 7.6 mm
  buzzer: mod("buzzer", "C\xF2i buzzer", 64, 60, 1.6, "real", (w, h) => rowPins([["+", "+"], ["\u2212", "\u2212"]], w, h - 3, "b", 66)),
  // SG90: thân 32 mm
  servo: mod("servo", "Servo SG90", 96, 74, 2.9, "real", (w, h) => rowPins([["GND", "GND", "gnd"], ["VCC", "VCC", "pwr"], ["SIG", "SIG", "io"]], w, h - 6, "b"), { hdr: true }),
  // keypad màng 69×77 mm, 8 chân bus 2.54
  keypad: mod("keypad", "Keypad 4\xD74", 168, 190, 3.56, "behavior", (w, h) => rowPins([
    ["R1", "R1"],
    ["R2", "R2"],
    ["R3", "R3"],
    ["R4", "R4"],
    ["C1", "C1"],
    ["C2", "C2"],
    ["C3", "C3"],
    ["C4", "C4"]
  ], w, h - 2, "b"), { hdr: true }),
  "rgb-led": mod("rgb-led", "LED RGB", 80, 60, 0.6, "real", (w, h) => rowPins([["R", "R"], ["G", "G"], ["B", "B"], ["C", "\u2212", "gnd"]], w, h - 1, "b")),
  // LED 7 đoạn 0.56": 12.7×19 mm, 2 hàng chân
  seg7: mod("seg7", "7 \u0111o\u1EA1n", 74, 110, 1.5, "real", (w, h) => [
    ...rowPins([["F", "f"], ["G", "g"], ["A", "a"], ["B", "b"]], w, 0, "t"),
    ...rowPins([["E", "e"], ["D", "d"], ["COM", "\u2212", "gnd"], ["C", "c"]], w, h, "b")
  ], { hdr: true }),
  // HC-SR501: bo 32 mm
  pir: mod("pir", "PIR chuy\u1EC3n \u0111\u1ED9ng", 70, 74, 3.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 6, "b"), { hdr: true }),
  // module relay 1 kênh 50×26 mm: header trái, cực vít 5.08 mm bên phải
  relay: mod("relay", "Relay 1 k\xEAnh", 92, 60, 4.5, "real", (w, h) => [
    ...colPins([["IN", "IN"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], h, 0, "l"),
    ...colPins([["NO", "NO"], ["COM", "C"], ["NC", "NC"]], h, w, "r", 44)
  ], { hdr: true }),
  // motor DC 24 mm
  "dc-motor": mod("dc-motor", "\u0110\u1ED9ng c\u01A1 DC", 84, 74, 4, "real", (_w, h) => colPins([["IN1", "IN1"], ["IN2", "IN2"], ["EN", "EN"]], h, 0, "l"), { hdr: true }),
  // HC-SR04: 45×20 mm
  ultrasonic: mod("ultrasonic", "HC-SR04", 96, 56, 4.06, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["TRIG", "T"], ["ECHO", "E"], ["GND", "G", "gnd"]], w, h - 8, "b"), { hdr: true }),
  "ir-receiver": mod("ir-receiver", "\u0110\u1EA7u thu IR", 44, 40, 1.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  // remote mini 38×86 mm
  "ir-remote": mod("ir-remote", "Remote IR", 64, 120, 5.6, "real", () => []),
  // RC522: 40×60 mm
  "rfid-reader": mod("rfid-reader", "RFID RC522", 96, 110, 4.2, "real", (w, h) => rowPins([
    ["SDA", "S"],
    ["SCK", "C"],
    ["MOSI", "I"],
    ["MISO", "O"],
    ["IRQ", "Q"],
    ["GND", "G", "gnd"],
    ["RST", "R"],
    ["3V3", "3", "pwr"]
  ], w, h - 6, "b"), { hdr: true }),
  // thẻ ISO 85.6×54 mm
  "rfid-card": mod("rfid-card", "Th\u1EBB RFID", 84, 52, 8.8, "behavior", () => []),
  ldr: mod("ldr", "Quang tr\u1EDF LDR", 56, 66, 0.95, "real", () => [
    { id: "1", label: "1", dx: 16, dy: 62, side: "b" },
    { id: "2", label: "2", dx: 38, dy: 62, side: "b" }
  ]),
  // biến trở núm xoay 16 mm, chân cách 5 mm
  pot: mod("pot", "Bi\u1EBFn tr\u1EDF", 56, 60, 2, "real", (w, h) => rowPins([["1", "1"], ["W", "W"], ["3", "3"]], w, h - 4, "b", 44)),
  // ---- Linh kiện rời & IC (GĐ4) ----
  resistor: mod("resistor", "\u0110i\u1EC7n tr\u1EDF", 64, 24, 1.4, "real", (w, h) => [
    { id: "1", label: "1", dx: 0, dy: Math.round(h / 2), side: "l" },
    { id: "2", label: "2", dx: w, dy: Math.round(h / 2), side: "r" }
  ]),
  capacitor: mod("capacitor", "T\u1EE5 \u0111i\u1EC7n", 40, 40, 1.2, "behavior", (w, h) => rowPins([["+", "+"], ["\u2212", "\u2212", "gnd"]], w, h - 2, "b")),
  "transistor-npn": mod("transistor-npn", "S8050 NPN", 56, 66, 0.9, "real", (w, h) => rowPins([["E", "E"], ["B", "B"], ["C", "C"]], w, h - 2, "b")),
  "transistor-pnp": mod("transistor-pnp", "S8550 PNP", 56, 66, 0.9, "real", (w, h) => rowPins([["E", "E"], ["B", "B"], ["C", "C"]], w, h - 2, "b")),
  diode: mod("diode", "Diode 1N4007", 56, 24, 1.5, "real", (w, h) => [
    { id: "A", label: "A", dx: 0, dy: Math.round(h / 2), side: "l" },
    { id: "K", label: "K", dx: w, dy: Math.round(h / 2), side: "r" }
  ]),
  ntc: mod("ntc", "NTC 10k", 44, 46, 1, "real", (w, h) => rowPins([["1", "1"], ["2", "2"]], w, h - 2, "b")),
  // DIP-16 / DIP-8: chân 2.54 mm, hai hàng cách 7.62 mm
  hc595: dip(
    "hc595",
    "74HC595",
    [["Q1", "Q1"], ["Q2", "Q2"], ["Q3", "Q3"], ["Q4", "Q4"], ["Q5", "Q5"], ["Q6", "Q6"], ["Q7", "Q7"], ["GND", "GND", "gnd"]],
    [["Q7S", "QH\u2032"], ["MR", "MR"], ["SH", "SH"], ["ST", "ST"], ["OE", "OE"], ["DS", "DS"], ["Q0", "Q0"], ["VCC", "VCC", "pwr"]]
  ),
  l293d: dip(
    "l293d",
    "L293D",
    [["EN1", "EN1"], ["IN1", "IN1"], ["OUT1", "OUT1"], ["GND", "GND", "gnd"], ["GND5", "GND", "gnd"], ["OUT2", "OUT2"], ["IN2", "IN2"], ["VCC2", "VCC2", "pwr"]],
    [["EN2", "EN2"], ["IN3", "IN3"], ["OUT3", "OUT3"], ["GND12", "GND", "gnd"], ["GND13", "GND", "gnd"], ["OUT4", "OUT4"], ["IN4", "IN4"], ["VCC1", "VCC1", "pwr"]]
  ),
  eeprom: dip(
    "eeprom",
    "EEPROM 24C256",
    [["A0", "A0"], ["A1", "A1"], ["A2", "A2"], ["GND", "GND", "gnd"]],
    [["SDA", "SDA"], ["SCL", "SCL"], ["WP", "WP"], ["VCC", "VCC", "pwr"]]
  ),
  // ---- Phase C: linh kiện bậc QEMU-slave (giao thức thật I2C/SPI/1-wire) ----
  dht22: mod("dht22", "DHT22 \u1EA9m/nhi\u1EC7t", 100, 74, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["DAT", "D"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  // OLED 0.96" 27×27 mm
  ssd1306: mod("ssd1306", "OLED SSD1306", 140, 96, 1.67, "real", (w, h) => rowPins([["GND", "G", "gnd"], ["VCC", "V", "pwr"], ["SCL", "C"], ["SDA", "D"]], w, h - 3, "b"), { hdr: true }),
  // LCD 1602 + backpack I2C: 80×36 mm
  lcd1602: mod("lcd1602", "LCD 16\xD72 (I2C)", 176, 72, 3.94, "real", (w, h) => rowPins([["GND", "G", "gnd"], ["VCC", "V", "pwr"], ["SDA", "D"], ["SCL", "C"]], w, h - 6, "b"), { hdr: true }),
  // ma trận 8×8 32×32 mm
  max7219: mod("max7219", "Matrix MAX7219", 104, 104, 2.66, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["DIN", "D"], ["CS", "C"], ["CLK", "K"]], w, h - 5, "b"), { hdr: true }),
  joystick: mod("joystick", "Joystick 2 tr\u1EE5c", 100, 112, 2.25, "real", (w, h) => rowPins([["GND", "G", "gnd"], ["VCC", "V", "pwr"], ["VRX", "X"], ["VRY", "Y"], ["SW", "S"]], w, h - 4, "b"), { hdr: true }),
  tmp36: mod("tmp36", "TMP36 nhi\u1EC7t", 44, 66, 0.9, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  mq2: mod("mq2", "MQ-2 kh\xED gas", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  soil: mod("soil", "\u0110\u1ED9 \u1EA9m \u0111\u1EA5t", 76, 80, 3.6, "real", (w) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, 10, "t"), { hdr: true }),
  "slide-switch": mod("slide-switch", "C\xF4ng t\u1EAFc tr\u01B0\u1EE3t", 60, 40, 1.3, "real", (w, h) => rowPins([["L", "1"], ["C", "C"], ["R", "2"]], w, h - 2, "b")),
  // DIP switch 4 vị trí: DIP-8
  dip4: mod("dip4", "DIP switch \xD74", 96, 52, 1, "real", () => [
    { id: "1A", label: "1", dx: 12, dy: 0, side: "t" },
    { id: "2A", label: "2", dx: 34, dy: 0, side: "t" },
    { id: "3A", label: "3", dx: 56, dy: 0, side: "t" },
    { id: "4A", label: "4", dx: 78, dy: 0, side: "t" },
    { id: "1B", label: "1", dx: 12, dy: 52, side: "b" },
    { id: "2B", label: "2", dx: 34, dy: 52, side: "b" },
    { id: "3B", label: "3", dx: 56, dy: 52, side: "b" },
    { id: "4B", label: "4", dx: 78, dy: 52, side: "b" }
  ]),
  // encoder EC11: 12 mm
  rotary: mod("rotary", "Rotary encoder", 60, 70, 1.7, "real", (w, h) => rowPins([["GND", "G", "gnd"], ["A", "A"], ["B", "B"], ["SW", "S"]], w, h - 3, "b")),
  // 28BYJ-48 + driver: thân Ø28 mm, tai 42 mm
  stepper: mod("stepper", "Stepper 28BYJ-48", 120, 96, 3, "real", (w, h) => [
    ...colPins([["IN1", "1"], ["IN2", "2"], ["IN3", "3"], ["IN4", "4"]], h, 0, "l"),
    ...rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"]], w - 40, h - 6, "b")
  ], { hdr: true }),
  // ZS-042: 38×22 mm
  rtc: mod("rtc", "RTC DS1307", 76, 60, 4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 8, "b"), { hdr: true }),
  // GY-521: 20×16 mm
  mpu6050: mod("mpu6050", "MPU6050 IMU", 84, 60, 2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["AD0", "A"], ["INT", "I"]], w, h - 4, "b"), { hdr: true }),
  // ================= Linh kiện mở rộng (chuẩn cỡ thật, thang 8.66 u/mm) =================
  // ---- Nhập liệu ----
  "button-6": mod("button-6", "N\xFAt b\u1EA5m 6mm", 40, 40, 1.3, "real", (w, h) => [
    { id: "1", label: "1", dx: 0, dy: Math.round(h / 2), side: "l" },
    { id: "2", label: "2", dx: w, dy: Math.round(h / 2), side: "r" }
  ]),
  dip8: dip(
    "dip8",
    "DIP switch \xD78",
    [["1A", "1"], ["2A", "2"], ["3A", "3"], ["4A", "4"], ["5A", "5"], ["6A", "6"], ["7A", "7"], ["8A", "8"]],
    [["8B", "8"], ["7B", "7"], ["6B", "6"], ["5B", "5"], ["4B", "4"], ["3B", "3"], ["2B", "2"], ["1B", "1"]]
  ),
  "slide-pot": mod("slide-pot", "Bi\u1EBFn tr\u1EDF tr\u01B0\u1EE3t", 100, 36, 3.9, "real", (w, h) => rowPins([["1", "1"], ["W", "W"], ["3", "3"]], w, h - 4, "b", 44)),
  "keypad-3x4": mod("keypad-3x4", "Keypad 3\xD74", 168, 190, 1.6, "behavior", (w, h) => rowPins([
    ["R1", "R1"],
    ["R2", "R2"],
    ["R3", "R3"],
    ["R4", "R4"],
    ["C1", "C1"],
    ["C2", "C2"],
    ["C3", "C3"]
  ], w, h - 2, "b"), { hdr: true }),
  touch: mod("touch", "Ch\u1EA1m TTP223", 76, 60, 2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  tilt: mod("tilt", "C\u1EA3m bi\u1EBFn nghi\xEAng", 76, 60, 2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["DO", "D"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  reed: mod("reed", "C\xF4ng t\u1EAFc t\u1EEB", 60, 24, 1.6, "real", (w, h) => [
    { id: "1", label: "1", dx: 0, dy: Math.round(h / 2), side: "l" },
    { id: "2", label: "2", dx: w, dy: Math.round(h / 2), side: "r" }
  ]),
  hall: mod("hall", "Hall A3144", 56, 66, 0.9, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  "ir-obstacle": mod("ir-obstacle", "V\u1EADt c\u1EA3n IR", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  track: mod("track", "C\u1EA3m bi\u1EBFn v\u1EA1ch", 76, 60, 2.5, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  "clock-gen": mod("clock-gen", "Ph\xE1t xung", 76, 60, 2, "real", (w, h) => rowPins([["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  // ---- Cảm biến analog (inject ADC) ----
  lm35: mod("lm35", "LM35 nhi\u1EC7t", 44, 66, 0.9, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  flame: mod("flame", "L\u1EEDa IR", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  rain: mod("rain", "M\u01B0a", 76, 60, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  sound: mod("sound", "\xC2m thanh KY-038", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  mq3: mod("mq3", "MQ-3 c\u1ED3n", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  mq5: mod("mq5", "MQ-5 gas", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  mq7: mod("mq7", "MQ-7 CO", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  mq9: mod("mq9", "MQ-9 CO/d\u1EC5 ch\xE1y", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  mq135: mod("mq135", "MQ-135 kh\xF4ng kh\xED", 88, 84, 3.1, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 6, "b"), { hdr: true }),
  water: mod("water", "M\u1EF1c n\u01B0\u1EDBc", 76, 60, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["S", "S"]], w, h - 4, "b"), { hdr: true }),
  flex: mod("flex", "C\u1EA3m bi\u1EBFn u\u1ED1n", 100, 24, 6, "real", (w, h) => [
    { id: "1", label: "1", dx: 0, dy: Math.round(h / 2), side: "l" },
    { id: "SIG", label: "S", dx: w, dy: Math.round(h / 2), side: "r" }
  ]),
  force: mod("force", "L\u1EF1c FSR402", 60, 66, 2.4, "real", (w, h) => rowPins([["1", "1"], ["SIG", "S"]], w, h - 2, "b")),
  pulse: mod("pulse", "Nh\u1ECBp tim", 76, 60, 1.8, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["SIG", "S"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  mic: mod("mic", "Mic MAX9814", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  mic4466: mod("mic4466", "Mic MAX4466", 76, 60, 2.6, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  acs712: mod("acs712", "D\xF2ng ACS712", 92, 60, 2.8, "real", (w, h) => [
    ...rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"),
    ...colPins([["IPP", "IP+"], ["IPM", "IP\u2212"]], h, w, "r", 44)
  ], { hdr: true }),
  "volt-div": mod("volt-div", "\u0110o \xE1p 25V", 76, 60, 2.4, "real", (w, h) => rowPins([["S", "S"], ["P", "+", "pwr"], ["M", "\u2212", "gnd"]], w, h - 4, "b"), { hdr: true }),
  turbidity: mod("turbidity", "\u0110\u1ED9 \u0111\u1EE5c n\u01B0\u1EDBc", 76, 60, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  ph: mod("ph", "\u0110\u1ED9 pH", 76, 60, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"], ["D0", "D"]], w, h - 4, "b"), { hdr: true }),
  uv: mod("uv", "UV GUVA-S12SD", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  "soil-cap": mod("soil-cap", "\u0110\u1ED9 \u1EA9m \u0111\u1EA5t \u0111i\u1EC7n dung", 76, 80, 3.5, "real", (w) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["A0", "A"]], w, 10, "t"), { hdr: true }),
  // ---- Truyền động / driver ----
  fan: mod("fan", "Qu\u1EA1t DC 5V", 80, 80, 4.3, "real", (w, h) => rowPins([["+", "+", "pwr"], ["\u2212", "\u2212", "gnd"]], w, h - 6, "b")),
  pump: mod("pump", "B\u01A1m mini", 64, 70, 3, "real", (w, h) => rowPins([["+", "+", "pwr"], ["\u2212", "\u2212", "gnd"]], w, h - 6, "b")),
  vibro: mod("vibro", "Motor rung", 48, 48, 1.8, "real", (w, h) => rowPins([["+", "+", "pwr"], ["\u2212", "\u2212", "gnd"]], w, h - 4, "b")),
  solenoid: mod("solenoid", "Solenoid", 80, 56, 3, "real", (w, h) => rowPins([["+", "+", "pwr"], ["\u2212", "\u2212", "gnd"]], w, h - 6, "b")),
  speaker: mod("speaker", "Loa 8\u03A9", 80, 80, 3.2, "real", (w, h) => rowPins([["+", "+"], ["\u2212", "\u2212", "gnd"]], w, h - 6, "b")),
  "ir-led": mod("ir-led", "LED h\u1ED3ng ngo\u1EA1i", 44, 66, 1, "real", () => [
    { id: "A", label: "+", dx: 11, dy: 64, side: "b", role: "io" },
    { id: "K", label: "\u2212", dx: 33, dy: 64, side: "b", role: "io" }
  ]),
  "servo-mg996": mod("servo-mg996", "Servo MG996R", 96, 74, 3.6, "real", (w, h) => rowPins([["GND", "GND", "gnd"], ["VCC", "VCC", "pwr"], ["SIG", "SIG", "io"]], w, h - 6, "b"), { hdr: true }),
  nema17: mod("nema17", "Stepper NEMA17", 84, 74, 4.3, "real", (w, h) => rowPins([["AP", "A+"], ["AM", "A\u2212"], ["BP", "B+"], ["BM", "B\u2212"]], w, h - 6, "b")),
  l298n: mod("l298n", "Driver L298N", 130, 96, 3, "real", (w, h) => [
    ...colPins([["EN1", "EA"], ["IN1", "I1"], ["IN2", "I2"], ["IN3", "I3"], ["IN4", "I4"], ["EN2", "EB"]], h, 0, "l"),
    ...colPins([["OUT1", "O1"], ["OUT2", "O2"], ["OUT3", "O3"], ["OUT4", "O4"]], h, w, "r", 44),
    ...rowPins([["V12", "12V", "pwr"], ["GND", "G", "gnd"], ["V5", "5V", "pwr"]], w, h - 4, "b")
  ], { hdr: true }),
  uln2003: mod("uln2003", "Board ULN2003", 120, 96, 2.8, "real", (w, h) => [
    ...colPins([["IN1", "1"], ["IN2", "2"], ["IN3", "3"], ["IN4", "4"]], h, 0, "l"),
    ...colPins([["OUT1", "O1"], ["OUT2", "O2"], ["OUT3", "O3"], ["OUT4", "O4"]], h, w, "r", 44),
    ...rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"]], w, h - 4, "b")
  ], { hdr: true }),
  a4988: dip(
    "a4988",
    "Driver A4988",
    [["EN", "EN"], ["MS1", "MS1"], ["MS2", "MS2"], ["MS3", "MS3"], ["RST", "RST"], ["SLP", "SLP"], ["DIR", "DIR"], ["STEP", "STEP"]],
    [["GND", "GND", "gnd"], ["VDD", "VDD", "pwr"], ["B1", "1B"], ["A1", "1A"], ["A2", "2A"], ["B2", "2B"], ["GNDM", "GND", "gnd"], ["VMOT", "VMOT", "pwr"]]
  ),
  hc165: dip(
    "hc165",
    "74HC165",
    [["PL", "PL"], ["CP", "CP"], ["D4", "D4"], ["D5", "D5"], ["D6", "D6"], ["D7", "D7"], ["Q7N", "Q7\u0305"], ["GND", "GND", "gnd"]],
    [["Q7", "Q7"], ["DS", "DS"], ["D0", "D0"], ["D1", "D1"], ["D2", "D2"], ["D3", "D3"], ["INH", "INH"], ["VCC", "VCC", "pwr"]]
  ),
  "relay-2": mod("relay-2", "Relay 2 k\xEAnh", 92, 60, 4.3, "real", (w, h) => [
    ...colPins([["IN1", "I1"], ["IN2", "I2"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], h, 0, "l"),
    ...colPins([["NO1", "NO1"], ["C1", "C1"], ["NC1", "NC1"], ["NO2", "NO2"], ["C2", "C2"], ["NC2", "NC2"]], h, w, "r")
  ], { hdr: true }),
  "relay-4": mod("relay-4", "Relay 4 k\xEAnh", 92, 60, 6.5, "real", (w, h) => [
    ...colPins([["IN1", "I1"], ["IN2", "I2"], ["IN3", "I3"], ["IN4", "I4"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], h, 0, "l"),
    ...colPins([["NO1", "NO1"], ["C1", "C1"], ["NC1", "NC1"], ["NO2", "NO2"], ["C2", "C2"], ["NC2", "NC2"], ["NO3", "NO3"], ["C3", "C3"], ["NC3", "NC3"], ["NO4", "NO4"], ["C4", "C4"], ["NC4", "NC4"]], h, w, "r")
  ], { hdr: true }),
  // ---- Hiển thị ----
  "led-bar": mod("led-bar", "Thanh LED 10", 240, 46, 1.2, "real", (w, h) => [
    ...rowPins([["A1", "1"], ["A2", "2"], ["A3", "3"], ["A4", "4"], ["A5", "5"], ["A6", "6"], ["A7", "7"], ["A8", "8"], ["A9", "9"], ["A10", "A"]], w, 0, "t"),
    ...rowPins([["K1", "1"], ["K2", "2"], ["K3", "3"], ["K4", "4"], ["K5", "5"], ["K6", "6"], ["K7", "7"], ["K8", "8"], ["K9", "9"], ["K10", "K"]], w, h, "b")
  ], { hdr: true }),
  "seg7-4": mod("seg7-4", "7 \u0111o\u1EA1n \xD74", 176, 72, 2.5, "real", (w, h) => [
    ...rowPins([["A", "a"], ["B", "b"], ["F", "f"], ["G", "g"], ["D1", "1"], ["D2", "2"]], w, 0, "t"),
    ...rowPins([["C", "c"], ["D", "d"], ["E", "e"], ["DP", "."], ["D3", "3"], ["D4", "4"]], w, h, "b")
  ], { hdr: true }),
  // ---- Nguồn ----
  bat9v: mod("bat9v", "Pin 9V", 64, 80, 3, "real", (w) => [
    { id: "VP", label: "+", dx: w / 2 - 22, dy: 0, side: "t", role: "pwr" },
    { id: "VM", label: "\u2212", dx: w / 2 + 22, dy: 0, side: "t", role: "gnd" }
  ]),
  "holder-aa": mod("holder-aa", "Khay 4\xD7AA", 100, 60, 4.9, "real", (w, h) => [
    { id: "VP", label: "+", dx: 0, dy: h / 2, side: "l", role: "pwr" },
    { id: "VM", label: "\u2212", dx: w, dy: h / 2, side: "r", role: "gnd" }
  ]),
  solar: mod("solar", "Pin m\u1EB7t tr\u1EDDi", 100, 80, 4, "real", (w, h) => rowPins([["VP", "+", "pwr"], ["VM", "\u2212", "gnd"]], w, h - 4, "b")),
  buck2596: mod("buck2596", "H\u1EA1 \xE1p LM2596", 92, 60, 4, "real", (w, h) => [
    ...colPins([["INP", "IN+", "pwr"], ["INM", "IN\u2212", "gnd"]], h, 0, "l", 44),
    ...colPins([["OUTP", "OUT+", "pwr"], ["OUTM", "OUT\u2212", "gnd"]], h, w, "r", 44)
  ]),
  // ---- Cảm biến / module I2C (slave dntu.regfile, giá trị đẩy qua i2cset) ----
  bh1750: mod("bh1750", "\xC1nh s\xE1ng BH1750", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["ADDR", "A"]], w, h - 4, "b"), { hdr: true }),
  sht31: mod("sht31", "SHT31 \u1EA9m/nhi\u1EC7t", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  bmp280: mod("bmp280", "BMP280 \xE1p su\u1EA5t", 76, 60, 2.6, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["SDO", "O"]], w, h - 4, "b"), { hdr: true }),
  bmp180: mod("bmp180", "BMP180 \xE1p su\u1EA5t", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  ds3231: mod("ds3231", "RTC DS3231", 76, 60, 4.3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 8, "b"), { hdr: true }),
  pcf8563: mod("pcf8563", "RTC PCF8563", 76, 60, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 6, "b"), { hdr: true }),
  ads1115: mod("ads1115", "ADC 16-bit ADS1115", 76, 60, 3, "real", (w, h) => [
    ...colPins([["A0", "A0"], ["A1", "A1"], ["A2", "A2"], ["A3", "A3"]], h, 0, "l"),
    ...rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["ADDR", "A"]], w, h - 6, "b")
  ], { hdr: true }),
  adxl345: mod("adxl345", "Gia t\u1ED1c ADXL345", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["INT1", "I"]], w, h - 4, "b"), { hdr: true }),
  hmc5883: mod("hmc5883", "La b\xE0n HMC5883", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["DRDY", "R"]], w, h - 4, "b"), { hdr: true }),
  qmc5883: mod("qmc5883", "La b\xE0n QMC5883", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["DRDY", "R"]], w, h - 4, "b"), { hdr: true }),
  ina219: mod("ina219", "D\xF2ng/\xE1p INA219", 76, 60, 3, "real", (w, h) => [
    ...colPins([["INP", "IN+"], ["INM", "IN\u2212"]], h, w, "r", 44),
    ...rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 6, "b")
  ], { hdr: true }),
  ina226: mod("ina226", "D\xF2ng/\xE1p INA226", 76, 60, 3, "real", (w, h) => [
    ...colPins([["INP", "IN+"], ["INM", "IN\u2212"]], h, w, "r", 44),
    ...rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 6, "b")
  ], { hdr: true }),
  mlx90614: mod("mlx90614", "Nhi\u1EC7t IR MLX90614", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  vl53l0x: mod("vl53l0x", "Laser ToF VL53L0X", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["GPIO1", "I"]], w, h - 4, "b"), { hdr: true }),
  max30102: mod("max30102", "Nh\u1ECBp/SpO2 MAX30102", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["INT", "I"]], w, h - 4, "b"), { hdr: true }),
  mcp23017: dip(
    "mcp23017",
    "M\u1EDF r\u1ED9ng MCP23017",
    [["GPB0", "B0"], ["GPB1", "B1"], ["GPB2", "B2"], ["GPB3", "B3"], ["GPB4", "B4"], ["GPB5", "B5"], ["GPB6", "B6"], ["GPB7", "B7"], ["VDD", "VDD", "pwr"], ["VSS", "VSS", "gnd"], ["NC1", "NC"], ["SCL", "SCL"], ["SDA", "SDA"], ["NC2", "NC"]],
    [["A0", "A0"], ["A1", "A1"], ["A2", "A2"], ["RST", "RST"], ["INTB", "IB"], ["INTA", "IA"], ["GPA0", "A0"], ["GPA1", "A1"], ["GPA2", "A2"], ["GPA3", "A3"], ["GPA4", "A4"], ["GPA5", "A5"], ["GPA6", "A6"], ["GPA7", "A7"]]
  ),
  aht20: mod("aht20", "AHT20 \u1EA9m/nhi\u1EC7t", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  sgp30: mod("sgp30", "Kh\xED SGP30", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  as5600: mod("as5600", "Encoder g\xF3c AS5600", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["OUT", "O"]], w, h - 4, "b"), { hdr: true }),
  lsm6ds3: mod("lsm6ds3", "IMU LSM6DS3", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["INT1", "I"]], w, h - 4, "b"), { hdr: true }),
  tsl2561: mod("tsl2561", "\xC1nh s\xE1ng TSL2561", 76, 60, 2.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"], ["INT", "I"]], w, h - 4, "b"), { hdr: true }),
  hdc1080: mod("hdc1080", "HDC1080 \u1EA9m/nhi\u1EC7t", 76, 60, 2.2, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["SCL", "C"], ["SDA", "D"]], w, h - 4, "b"), { hdr: true }),
  "ir-rx38": mod("ir-rx38", "\u0110\u1EA7u thu VS1838B", 44, 40, 1.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["OUT", "O"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  // ---- Linh kiện giao thức (decode trong trình duyệt, engine AVR) ----
  ws2812: mod("ws2812", "D\u1EA3i NeoPixel WS2812", 180, 36, 1, "real", (w, h) => [
    ...colPins([["VCC", "5V", "pwr"], ["DIN", "DIN"], ["GND", "G", "gnd"]], h, 0, "l"),
    ...colPins([["DOUT", "DO"]], h, w, "r")
  ]),
  "led-ring": mod("led-ring", "V\xF2ng NeoPixel \xD712", 110, 110, 1, "real", (w, h) => rowPins([["VCC", "5V", "pwr"], ["DIN", "DI"], ["GND", "G", "gnd"], ["DOUT", "DO"]], w, h - 4, "b")),
  "led-matrix-ws": mod("led-matrix-ws", "Ma tr\u1EADn WS2812 8\xD78", 130, 130, 1, "real", (w, h) => rowPins([["VCC", "5V", "pwr"], ["DIN", "DI"], ["GND", "G", "gnd"]], w, h - 4, "b")),
  ds18b20: mod("ds18b20", "DS18B20 1-wire", 50, 60, 1, "real", (w, h) => rowPins([["VDD", "V", "pwr"], ["DAT", "DQ"], ["GND", "G", "gnd"]], w, h - 2, "b")),
  tm1637: mod("tm1637", "\u0110\u1ED3ng h\u1ED3 TM1637", 120, 70, 3, "real", (w, h) => rowPins([["CLK", "CLK"], ["DIO", "DIO"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  hx711: mod("hx711", "C\xE2n HX711", 96, 60, 1, "real", (w, h) => [
    ...colPins([["EP", "E+"], ["EM", "E\u2212"], ["AM", "A\u2212"], ["AP", "A+"]], h, 0, "l"),
    ...rowPins([["DT", "DT"], ["SCK", "SCK"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], w, h - 5, "b")
  ], { hdr: true }),
  nokia5110: mod("nokia5110", "LCD Nokia 5110", 130, 100, 2.9, "real", (w, h) => rowPins([["RST", "RST"], ["CE", "CE"], ["DC", "DC"], ["DIN", "DIN"], ["CLK", "CLK"], ["VCC", "V", "pwr"], ["BL", "BL"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  st7735: mod("st7735", 'TFT ST7735 1.8"', 140, 90, 3.5, "real", (w, h) => rowPins([["CS", "CS"], ["DC", "DC"], ["RES", "RST"], ["MOSI", "SDA"], ["SCK", "SCK"], ["VCC", "V", "pwr"], ["BL", "BL"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  ili9341: mod("ili9341", 'TFT ILI9341 2.4"', 140, 100, 1, "real", (w, h) => rowPins([["CS", "CS"], ["DC", "DC"], ["RES", "RST"], ["MOSI", "SDI"], ["SCK", "SCK"], ["VCC", "V", "pwr"], ["LED", "LED"], ["MISO", "SDO"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  ds1302: mod("ds1302", "RTC DS1302", 96, 70, 3, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["CLK", "CLK"], ["DAT", "IO"], ["RST", "CE"]], w, h - 4, "b"), { hdr: true }),
  "gps-neo6m": mod("gps-neo6m", "GPS NEO-6M", 100, 80, 2.5, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["RX", "RX"], ["TX", "TX"]], w, h - 4, "b"), { hdr: true }),
  hc05: mod("hc05", "Bluetooth HC-05", 96, 70, 1.5, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["TXD", "TX"], ["RXD", "RX"]], w, h - 4, "b"), { hdr: true }),
  microsd: mod("microsd", "Th\u1EBB nh\u1EDB microSD", 110, 84, 1, "real", (w, h) => rowPins([["CS", "CS"], ["MOSI", "DI"], ["MISO", "DO"], ["SCK", "CK"], ["VCC", "V", "pwr"], ["GND", "G", "gnd"]], w, h - 4, "b"), { hdr: true }),
  "epaper-29": mod("epaper-29", 'E-paper 2.9"', 120, 130, 1.4, "real", (w, h) => rowPins([["VCC", "V", "pwr"], ["GND", "G", "gnd"], ["DIN", "DIN"], ["CLK", "CLK"], ["CS", "CS"], ["DC", "DC"], ["RST", "RST"], ["BUSY", "BSY"]], w, h - 4, "b"), { hdr: true }),
  // Arduino Nano — cùng ATmega328P với Uno, chạy avr8js chung
  "arduino-nano": {
    type: "arduino-nano",
    name: "Arduino Nano (avr8js)",
    w: 156,
    h: 390,
    fidelity: "real",
    pins: [
      // hàng trái J1: TX1,RX0,RST,GND,D2..D12
      ...["TX1", "RX0", "RST", "GND", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12"].map((id, i) => ({
        id,
        label: id,
        dx: 0,
        dy: 44 + i * PITCH,
        side: "l",
        gpio: id === "TX1" ? 1 : id === "RX0" ? 0 : id.startsWith("D") ? +id.slice(1) : void 0,
        role: id === "GND" ? "gnd" : "io"
      })),
      // hàng phải J2: D13,3V3,AREF,A0..A7,+5V,RST,GND,VIN
      ...["D13", "3V3", "AREF", "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "5V", "RST2", "GND2", "VIN"].map((id, i) => ({
        id,
        label: id === "RST2" ? "RST" : id === "GND2" ? "GND" : id,
        dx: 156,
        dy: 44 + i * PITCH,
        side: "r",
        gpio: id === "D13" ? 13 : /^A[0-7]$/.test(id) ? 14 + +id.slice(1) : void 0,
        role: id === "3V3" || id === "5V" || id === "VIN" ? "pwr" : id === "GND2" ? "gnd" : "io"
      }))
    ]
  }
};
PART_DEFS.breadboard = BREADBOARD_DEF;
for (const def of Object.values(PART_DEFS)) applyWokwiDef(def);

// src/pages/iot/avrDevs.ts
var hex = (b) => b.toString(16).padStart(2, "0");
var toHex = (buf) => Array.from(buf).map(hex).join("");
var Ssd1306 = class _Ssd1306 {
  fb = new Uint8Array(1024);
  col = 0;
  page = 0;
  colStart = 0;
  colEnd = 127;
  pageStart = 0;
  pageEnd = 7;
  mode = 2;
  // reset mặc định = page addressing; Adafruit gửi 0x20 0x00 → ngang
  argN = 0;
  args = [];
  argKind = 0;
  ctrl = 64;
  firstCtrl = true;
  dirty = false;
  /** trạng thái hiển thị (không nằm trong GDDRAM) */
  on = false;
  inverted = false;
  allOn = false;
  segRemap = false;
  // A1: cột 0 ↔ SEG127
  comReverse = false;
  // C8: quét COM ngược
  contrast = 127;
  idx;
  emit;
  constructor(idx, emit) {
    this.idx = idx;
    this.emit = emit;
  }
  static ARGS = {
    32: 1,
    33: 2,
    34: 2,
    129: 1,
    141: 1,
    168: 1,
    211: 1,
    213: 1,
    217: 1,
    218: 1,
    219: 1,
    38: 6,
    39: 6,
    41: 5,
    42: 5,
    163: 2
  };
  cmd(c) {
    if (this.argN > 0) {
      this.args.push(c);
      if (--this.argN === 0) this.applyArgs();
      return;
    }
    const n = _Ssd1306.ARGS[c];
    if (n) {
      this.argKind = c;
      this.args = [];
      this.argN = n;
      return;
    }
    if ((c & 248) === 176) this.page = c & 7;
    else if ((c & 240) === 0) this.col = this.col & 240 | c & 15;
    else if ((c & 240) === 16) this.col = (c & 15) << 4 | this.col & 15;
    else if (c === 166) this.inverted = false;
    else if (c === 167) this.inverted = true;
    else if (c === 164) this.allOn = false;
    else if (c === 165) this.allOn = true;
    else if (c === 174) this.on = false;
    else if (c === 175) this.on = true;
    else if (c === 160) this.segRemap = false;
    else if (c === 161) this.segRemap = true;
    else if (c === 192) this.comReverse = false;
    else if (c === 200) this.comReverse = true;
    this.dirty = true;
  }
  applyArgs() {
    const a = this.args;
    switch (this.argKind) {
      case 32:
        this.mode = a[0] & 3;
        break;
      case 33:
        this.colStart = a[0] & 127;
        this.colEnd = a[1] & 127;
        this.col = this.colStart;
        break;
      case 34:
        this.pageStart = a[0] & 7;
        this.pageEnd = a[1] & 7;
        this.page = this.pageStart;
        break;
      case 129:
        this.contrast = a[0];
        break;
    }
    this.dirty = true;
  }
  write(v) {
    if (this.firstCtrl) {
      this.ctrl = v;
      this.firstCtrl = false;
      return true;
    }
    if ((this.ctrl & 128) !== 0) this.firstCtrl = true;
    if ((this.ctrl & 64) === 0) {
      this.cmd(v);
      return true;
    }
    this.fb[(this.page & 7) * 128 + (this.col & 127)] = v;
    this.dirty = true;
    if (this.mode === 2) {
      this.col = this.col + 1 & 127;
    } else if (this.mode === 0) {
      if (this.col >= this.colEnd) {
        this.col = this.colStart;
        this.page = this.page >= this.pageEnd ? this.pageStart : this.page + 1 & 7;
      } else this.col++;
    } else {
      if (this.page >= this.pageEnd) {
        this.page = this.pageStart;
        this.col = this.col >= this.colEnd ? this.colStart : this.col + 1;
      } else this.page = this.page + 1 & 7;
    }
    return true;
  }
  read() {
    return 255;
  }
  /** Ảnh hiển thị thật: áp tắt màn / bật tất cả / đảo màu / remap. Mặc định Adafruit (A1+C8) = thẳng như bộ nhớ. */
  frame() {
    if (!this.on) return new Uint8Array(1024);
    const out = new Uint8Array(1024);
    const flipX = !this.segRemap, flipY = !this.comReverse;
    for (let p = 0; p < 8; p++) for (let c = 0; c < 128; c++) {
      let b = this.allOn ? 255 : this.fb[p * 128 + c];
      if (this.inverted) b = ~b & 255;
      let dp = p, dc = c;
      if (flipX) dc = 127 - c;
      if (flipY) {
        dp = 7 - p;
        let r = 0;
        for (let k = 0; k < 8; k++) if (b & 1 << k) r |= 1 << 7 - k;
        b = r;
      }
      out[dp * 128 + dc] = b;
    }
    return out;
  }
  onStop() {
    this.firstCtrl = true;
    if (this.dirty) {
      this.dirty = false;
      this.emit(`disp:${this.idx}`, toHex(this.frame()));
    }
  }
};
var PcfLcd = class {
  ddram = new Uint8Array(80).fill(32);
  cgram = new Uint8Array(64);
  toCg = false;
  addr = 0;
  incr = true;
  // entry mode I/D
  shiftOn = false;
  // entry mode S: dịch cả màn khi ghi
  shift = 0;
  // độ dịch màn (display shift)
  displayOn = false;
  mode4 = false;
  hi = -1;
  en = 0;
  emit;
  idx;
  constructor(idx, emit) {
    this.idx = idx;
    this.emit = emit;
  }
  bump() {
    if (this.toCg) {
      this.addr = this.addr + (this.incr ? 1 : -1) & 63;
      return;
    }
    this.addr = this.addr + (this.incr ? 1 : -1) & 127;
    if (this.shiftOn) this.shift = (this.shift + (this.incr ? 1 : -1) + 40) % 40;
  }
  exec(b, rs) {
    if (rs) {
      if (this.toCg) this.cgram[this.addr & 63] = b;
      else this.ddram[this.addr & 127] = b;
      this.bump();
      return;
    }
    if (b & 128) {
      this.toCg = false;
      this.addr = b & 127;
      return;
    }
    if (b & 64) {
      this.toCg = true;
      this.addr = b & 63;
      return;
    }
    if (b & 32) {
      this.mode4 = (b & 16) === 0;
      return;
    }
    if (b & 16) {
      const disp = (b & 8) !== 0, right = (b & 4) !== 0;
      if (disp) this.shift = (this.shift + (right ? -1 : 1) + 40) % 40;
      else this.addr = this.addr + (right ? 1 : -1) & 127;
      return;
    }
    if (b & 8) {
      this.displayOn = (b & 4) !== 0;
      return;
    }
    if (b & 4) {
      this.incr = (b & 2) !== 0;
      this.shiftOn = (b & 1) !== 0;
      return;
    }
    if (b === 1) {
      this.ddram.fill(32);
      this.addr = 0;
      this.shift = 0;
      this.incr = true;
      this.toCg = false;
      return;
    }
    if (b === 2) {
      this.addr = 0;
      this.shift = 0;
      this.toCg = false;
    }
  }
  latchNibble(nib, rs) {
    if (!this.mode4) {
      this.exec(nib << 4, rs);
      return;
    }
    if (this.hi < 0) {
      this.hi = nib;
      return;
    }
    const b = this.hi << 4 | nib;
    this.hi = -1;
    this.exec(b, rs);
  }
  write(v) {
    const en = v >> 2 & 1, rs = v & 1, rw = v >> 1 & 1, nib = v >> 4 & 15;
    if (this.en === 1 && en === 0 && rw === 0) this.latchNibble(nib, rs);
    this.en = en;
    return true;
  }
  read() {
    return 255;
  }
  /** 16 ký tự mỗi dòng sau khi áp độ dịch màn. */
  rows() {
    const r0 = new Uint8Array(16), r12 = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      r0[i] = this.ddram[(i + this.shift) % 40];
      r12[i] = this.ddram[64 + (i + this.shift) % 40];
    }
    return [r0, r12];
  }
  onStop() {
    const [r0, r12] = this.displayOn ? this.rows() : [new Uint8Array(16).fill(32), new Uint8Array(16).fill(32)];
    this.emit(`lcd:${this.idx}`, { l0: toHex(r0), l1: toHex(r12) });
  }
};
var St7735 = class {
  fb;
  madctl = 0;
  cmdState = 0;
  argN = 0;
  args = [];
  x0 = 0;
  y0 = 0;
  x1;
  y1;
  px = 0;
  py = 0;
  hi = -1;
  dirty = false;
  idx;
  emit;
  cs;
  dc;
  w;
  h;
  ili;
  constructor(idx, emit, cs, dc, w = 128, h = 160) {
    this.idx = idx;
    this.emit = emit;
    this.cs = cs;
    this.dc = dc;
    this.w = w;
    this.h = h;
    this.ili = w === 240;
    this.x1 = w - 1;
    this.y1 = h - 1;
    this.fb = new Uint16Array(w * h);
  }
  get lw() {
    return this.madctl & 32 ? this.h : this.w;
  }
  get lh() {
    return this.madctl & 32 ? this.w : this.h;
  }
  cmd(c) {
    this.args = [];
    switch (c) {
      case 42:
        this.argN = 4;
        this.cmdState = 42;
        break;
      // CASET
      case 43:
        this.argN = 4;
        this.cmdState = 43;
        break;
      // RASET
      case 54:
        this.argN = 1;
        this.cmdState = 54;
        break;
      // MADCTL
      case 44:
        this.cmdState = 44;
        this.argN = 0;
        this.px = this.x0;
        this.py = this.y0;
        this.hi = -1;
        break;
      // RAMWR
      default:
        this.cmdState = 0;
        this.argN = c === 1 || c === 40 || c === 41 || c === 17 ? 0 : 1;
    }
  }
  put(X, Y, col) {
    if (X < 0 || Y < 0 || X >= this.lw || Y >= this.lh) return;
    const mv = (this.madctl & 32) !== 0, mx = (this.madctl & 64) !== 0, my = (this.madctl & 128) !== 0;
    let c = mv ? Y : X, r = mv ? X : Y;
    if (mx) c = this.w - 1 - c;
    if (my) r = this.h - 1 - r;
    const px = this.w - 1 - c, py = this.ili ? r : this.h - 1 - r;
    const bgr = (this.madctl & 8) !== 0;
    if (this.ili ? !bgr : bgr) col = (col & 31) << 11 | col & 2016 | col >> 11;
    this.fb[py * this.w + px] = col;
    this.dirty = true;
  }
  onByte(v, dc) {
    if (dc === 0) {
      this.cmd(v);
      return 255;
    }
    if (this.argN > 0) {
      this.args.push(v);
      this.argN--;
      if (this.argN === 0) {
        const a = this.args;
        if (this.cmdState === 42) {
          this.x0 = a[0] << 8 | a[1];
          this.x1 = a[2] << 8 | a[3];
        }
        if (this.cmdState === 43) {
          this.y0 = a[0] << 8 | a[1];
          this.y1 = a[2] << 8 | a[3];
        }
        if (this.cmdState === 54) this.madctl = a[0];
      }
      return 255;
    }
    if (this.cmdState === 44) {
      if (this.hi < 0) {
        this.hi = v;
        return 255;
      }
      const col = this.hi << 8 | v;
      this.hi = -1;
      if (this.px <= this.x1 && this.py <= this.y1) this.put(this.px, this.py, col);
      this.px++;
      if (this.px > this.x1) {
        this.px = this.x0;
        this.py++;
      }
    }
    return 255;
  }
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.emit(`tft:${this.idx}`, toHex(this.fb));
  }
};
var Pcd8544 = class {
  fb = new Uint8Array(504);
  x = 0;
  y = 0;
  ext = false;
  dispMode = 0;
  // 0 = tắt/blank, 1 = bình thường, 2 = tất cả sáng, 3 = đảo màu
  dirty = false;
  vop = 0;
  idx;
  emit;
  cs;
  dc;
  constructor(idx, emit, cs, dc) {
    this.idx = idx;
    this.emit = emit;
    this.cs = cs;
    this.dc = dc;
  }
  onByte(v, dc) {
    if (dc === 0) {
      if ((v & 248) === 32) {
        this.ext = (v & 1) !== 0;
        return 255;
      }
      if (this.ext) {
        if (v & 128) this.vop = v & 127;
        return 255;
      }
      if ((v & 248) === 8) {
        const d = (v >> 2 & 1) << 1 | v & 1;
        this.dispMode = d === 0 ? 0 : d === 2 ? 1 : d === 1 ? 2 : 3;
        this.dirty = true;
      } else if ((v & 248) === 64) this.y = (v & 7) % 6;
      else if (v & 128) this.x = (v & 127) % 84;
      return 255;
    }
    this.fb[this.y * 84 + this.x] = v;
    this.dirty = true;
    if (++this.x >= 84) {
      this.x = 0;
      this.y = (this.y + 1) % 6;
    }
    return 255;
  }
  frame() {
    const out = new Uint8Array(504);
    if (this.dispMode === 2) out.fill(255);
    else if (this.dispMode !== 0) for (let i = 0; i < 504; i++) out[i] = this.dispMode === 3 ? ~this.fb[i] & 255 : this.fb[i];
    return out;
  }
  flush() {
    if (this.dirty) {
      this.dirty = false;
      this.emit(`pcd:${this.idx}`, toHex(this.frame()));
    }
  }
};
var Max7219 = class {
  digits = new Uint8Array(8);
  shutdown = true;
  test = false;
  scanLimit = 7;
  intensity = 0;
  decode = 0;
  b0 = -1;
  b1 = -1;
  idx;
  emit;
  cs;
  constructor(idx, emit, cs) {
    this.idx = idx;
    this.emit = emit;
    this.cs = cs;
  }
  onByte(v) {
    this.b0 = this.b1;
    this.b1 = v;
    return 255;
  }
  /** Ảnh các hàng đang hiển thị thật (áp shutdown/test/scan-limit). */
  rows() {
    if (this.shutdown) return new Array(8).fill(0);
    if (this.test) return new Array(8).fill(255);
    return Array.from(this.digits, (d, i) => i <= this.scanLimit ? d : 0);
  }
  onCs(level) {
    if (level !== 1) {
      return;
    }
    if (this.b0 >= 0) {
      const reg = this.b0 & 15, val = this.b1;
      if (reg >= 1 && reg <= 8) {
        this.digits[reg - 1] = val;
        this.emit(`mtx-row:${this.idx}:${reg - 1}`, val);
      } else if (reg === 9) this.decode = val;
      else if (reg === 10) this.intensity = val & 15;
      else if (reg === 11) this.scanLimit = val & 7;
      else if (reg === 12) this.shutdown = (val & 1) === 0;
      else if (reg === 15) this.test = (val & 1) === 1;
    }
    this.b0 = -1;
    this.b1 = -1;
    this.emit(`mtx:${this.idx}`, this.rows());
  }
};
var Ds18b20 = class {
  state = "idle";
  tFall = -1;
  bitCnt = 0;
  byte = 0;
  padIdx = 0;
  pendingLow = false;
  // read slot bit-0 chờ master thả
  driving = false;
  // đang tự kéo pin — bỏ qua edge do mình tạo
  pad = new Uint8Array(9);
  gpio;
  tempC;
  drv;
  clock;
  constructor(gpio, tempC, drv, clock) {
    this.gpio = gpio;
    this.tempC = tempC;
    this.drv = drv;
    this.clock = clock;
    this.drv(1);
  }
  setTemp(t2) {
    const v = Math.round(t2 * 16) & 65535;
    this.pad[0] = v & 255;
    this.pad[1] = v >> 8 & 255;
    this.pad[2] = 75;
    this.pad[3] = 70;
    this.pad[4] = 127;
    this.pad[5] = 255;
    this.pad[6] = 0;
    this.pad[7] = 0;
    this.pad[8] = crc8(this.pad.slice(0, 8));
  }
  update() {
    this.setTemp(this.tempC());
  }
  driveFor(lvl, holdCyc) {
    this.driving = true;
    this.drv(lvl);
    if (holdCyc > 0) this.clock(() => {
      this.drv(null);
      this.driving = false;
    }, holdCyc);
    else this.driving = false;
  }
  onEdge(v, cyc) {
    if (this.driving) return;
    if (v === 0) {
      if (this.state === "read" && this.padIdx <= 8) {
        this.pendingLow = (this.pad[this.padIdx] >> this.bitCnt & 1) === 0;
        if (++this.bitCnt >= 8) {
          this.bitCnt = 0;
          this.padIdx++;
        }
      }
      this.tFall = cyc;
      return;
    }
    const low = this.tFall >= 0 ? cyc - this.tFall : 0;
    this.tFall = -1;
    if (low >= 7e3) {
      this.bitCnt = 0;
      this.byte = 0;
      this.padIdx = 0;
      this.pendingLow = false;
      this.state = "rom";
      this.clock(() => this.driveFor(0, 2400), 960);
      return;
    }
    if (this.state === "read" && this.pendingLow) {
      this.pendingLow = false;
      this.driveFor(0, 350);
      return;
    }
    this.pendingLow = false;
    if (this.state === "idle" || this.state === "read" || low <= 0) return;
    const bit = low < 260 ? 1 : 0;
    this.byte |= bit << this.bitCnt;
    if (++this.bitCnt < 8) return;
    const b = this.byte;
    this.byte = 0;
    this.bitCnt = 0;
    if (this.state === "rom") {
      this.state = b === 204 ? "func" : "idle";
    } else if (this.state === "func") {
      if (b === 68) {
        this.update();
        this.state = "idle";
      } else if (b === 190) {
        this.state = "read";
        this.bitCnt = 0;
        this.byte = 0;
        this.padIdx = 0;
      } else this.state = "idle";
    }
  }
};
var Tm1637 = class {
  inByte = false;
  bitCnt = 0;
  byte = 0;
  mode = "cmd";
  addr = 0;
  ackPhase = false;
  clkLvl = 1;
  dioLvl = 1;
  digits = new Uint8Array(6);
  clk;
  dio;
  idx;
  emit;
  drive;
  constructor(clk, dio, idx, emit, drive) {
    this.clk = clk;
    this.dio = dio;
    this.idx = idx;
    this.emit = emit;
    this.drive = drive;
  }
  onEdge(gpio, v) {
    if (gpio === this.clk) {
      this.clkLvl = v;
      if (v === 1) {
        if (!this.inByte) return;
        if (this.bitCnt < 8) {
          this.byte |= this.dioLvl << this.bitCnt;
          this.bitCnt++;
        } else if (!this.ackPhase) {
          this.ackPhase = true;
          this.drive(0);
        }
      } else {
        if (this.ackPhase) {
          this.ackPhase = false;
          this.drive(null);
          this.finishByte();
        }
      }
      return;
    }
    if (gpio === this.dio) {
      this.dioLvl = v;
      if (this.clkLvl !== 1) return;
      if (v === 0) {
        this.inByte = true;
        this.bitCnt = 0;
        this.byte = 0;
        this.ackPhase = false;
      } else if (this.inByte) {
        this.inByte = false;
        this.mode = "cmd";
      }
    }
  }
  finishByte() {
    const b = this.byte;
    this.byte = 0;
    this.bitCnt = 0;
    if (this.mode === "cmd") {
      if ((b & 240) === 192) {
        this.addr = b & 15;
        this.mode = "data";
      }
    } else {
      if (this.addr < 6) this.digits[this.addr++] = b;
      this.emit(`tm:${this.idx}`, Array.from(this.digits));
    }
  }
};
var Hx711 = class {
  bitsOut = 0;
  word = 0;
  armed = false;
  sck;
  dt;
  weightG;
  idx;
  emit;
  drive;
  constructor(sck, dt, weightG, idx, emit, drive) {
    this.sck = sck;
    this.dt = dt;
    this.weightG = weightG;
    this.idx = idx;
    this.emit = emit;
    this.drive = drive;
    this.arm();
  }
  arm() {
    this.word = Math.round(this.weightG() * 838.86) & 16777215;
    this.bitsOut = 0;
    this.armed = true;
    this.drive(0);
  }
  onEdge(gpio, v) {
    if (gpio !== this.sck || v !== 1) return;
    if (!this.armed) {
      this.arm();
      return;
    }
    if (this.bitsOut < 24) {
      this.drive((this.word >> 23 - this.bitsOut & 1) === 0 ? 0 : 1);
      this.bitsOut++;
    } else {
      const val = this.word & 8388608 ? this.word - 16777216 : this.word;
      this.emit(`hx:${this.idx}`, val);
      this.arm();
    }
  }
};
var US = 16;
var Dht22 = class {
  tFall = -1;
  driving = false;
  gpio;
  read;
  drv;
  clock;
  constructor(gpio, read, drv, clock) {
    this.gpio = gpio;
    this.read = read;
    this.drv = drv;
    this.clock = clock;
  }
  onEdge(v, cyc) {
    if (this.driving) return;
    if (v === 0) {
      this.tFall = cyc;
      return;
    }
    const low = this.tFall >= 0 ? cyc - this.tFall : 0;
    this.tFall = -1;
    if (low < 800 * US) return;
    const { t: t2, h } = this.read();
    const hv = Math.round(Math.max(0, Math.min(100, h)) * 10);
    const tv = Math.round(Math.max(-40, Math.min(80, t2)) * 10);
    const tw = tv < 0 ? -tv & 32767 | 32768 : tv;
    const bytes = [hv >> 8, hv & 255, tw >> 8, tw & 255];
    bytes.push(bytes[0] + bytes[1] + bytes[2] + bytes[3] & 255);
    const seq = [[null, 30], [0, 80], [1, 80]];
    for (const b of bytes) for (let i = 7; i >= 0; i--) seq.push([0, 50], [1, b >> i & 1 ? 70 : 26]);
    seq.push([0, 50]);
    this.driving = true;
    let at = 0;
    for (const [lvl, us] of seq) {
      const l = lvl;
      if (at === 0) this.drv(l);
      else this.clock(() => this.drv(l), at * US);
      at += us;
    }
    this.clock(() => {
      this.drv(null);
      this.driving = false;
    }, at * US);
  }
};
var Hcsr04 = class {
  tRise = -1;
  busy = false;
  trig;
  echo;
  dist;
  drvEcho;
  clock;
  constructor(trig, echo, dist, drvEcho, clock) {
    this.trig = trig;
    this.echo = echo;
    this.dist = dist;
    this.drvEcho = drvEcho;
    this.clock = clock;
    this.drvEcho(0);
  }
  onEdge(gpio, v, cyc) {
    if (gpio !== this.trig) return;
    if (v === 1) {
      this.tRise = cyc;
      return;
    }
    const high = this.tRise >= 0 ? cyc - this.tRise : 0;
    this.tRise = -1;
    if (high < 8 * US || this.busy) return;
    const cm = Math.max(2, Math.min(400, this.dist()));
    this.busy = true;
    this.clock(() => this.drvEcho(1), 300 * US);
    this.clock(() => {
      this.drvEcho(0);
      this.busy = false;
    }, Math.round((300 + cm * 58) * US));
  }
};
function crc8(buf) {
  let crc = 0;
  for (const b of buf) {
    let x = b ^ crc;
    for (let i = 0; i < 8; i++) x = x & 1 ? x >> 1 ^ 140 : x >> 1;
    crc = x;
  }
  return crc;
}

// scripts/iot-devs.test.ts
var pass = 0;
var fail = 0;
var failures = [];
function t(name, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    failures.push(`${name}
      ${e.message}`);
  }
}
var ok = (c, m) => {
  if (!c) throw new Error(m);
};
var eq = (a, b, m = "") => {
  if (a !== b) throw new Error(`${m} expected ${String(b)} got ${String(a)}`);
};
var unhex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
function ssd() {
  const last = {};
  const dev = new Ssd1306(0, (k, v) => {
    last[k] = v;
  });
  const tx = (...bytes) => {
    for (const b of bytes) dev.write(b);
    dev.onStop();
  };
  const cmds = (...c) => tx(0, ...c);
  const data = (arr) => {
    for (let i = 0; i < arr.length; i += 16) tx(64, ...Array.from(arr).slice(i, i + 16));
  };
  return { dev, last, tx, cmds, data, frame: () => unhex(last["disp:0"]) };
}
var ADAFRUIT_INIT = [174, 213, 128, 168, 63, 211, 0, 64, 141, 20, 32, 0, 161, 200, 218, 18, 129, 207, 217, 241, 219, 64, 164, 166, 175];
t("SSD1306: m\xE0n t\u1EAFt tr\u01B0\u1EDBc 0xAF \u2192 tr\u1EAFng/\u0111en ho\xE0n to\xE0n (kh\xF4ng hi\u1EC7n d\u1EEF li\u1EC7u)", () => {
  const s = ssd();
  s.cmds(33, 0, 127, 34, 0, 7);
  s.data(new Uint8Array(1024).fill(255));
  ok(s.frame().every((b) => b === 0), "m\xE0n ch\u01B0a b\u1EADt ph\u1EA3i t\u1ED1i");
});
t("SSD1306: Adafruit init + display(): 1024 byte \u0111\u1ED5 \u0111\u1EE7 8 page (ch\u1EBF \u0111\u1ED9 \u0111\u1ECBa ch\u1EC9 ngang, t\u1EF1 sang page k\u1EBF)", () => {
  const s = ssd();
  s.cmds(...ADAFRUIT_INIT);
  const src = Uint8Array.from({ length: 1024 }, (_, i) => i * 7 + 3 & 255);
  s.cmds(33, 0, 127, 34, 0, 7);
  s.data(src);
  eq(s.dev.fb[5 * 128 + 3], src[5 * 128 + 3], "page 5 col 3");
  eq(s.dev.fb[7 * 128 + 127], src[1023], "\xF4 cu\u1ED1i");
  for (let i = 0; i < 1024; i++) if (s.dev.fb[i] !== src[i]) throw new Error(`fb[${i}] l\u1EC7ch`);
});
t("SSD1306: \u1EA3nh ph\xE1t ra th\u1EB3ng nh\u01B0 b\u1ED9 nh\u1EDB khi A1+C8 (c\u1EA5u h\xECnh Adafruit)", () => {
  const s = ssd();
  s.cmds(...ADAFRUIT_INIT);
  const src = Uint8Array.from({ length: 1024 }, (_, i) => i * 13 + 1 & 255);
  s.cmds(33, 0, 127, 34, 0, 7);
  s.data(src);
  const f = s.frame();
  for (let i = 0; i < 1024; i++) if (f[i] !== src[i]) throw new Error(`frame[${i}] ${f[i]} != ${src[i]}`);
});
t("SSD1306: c\u1EEDa s\u1ED5 con (c\u1ED9t 10..19, page 2..3) qu\u1EA5n \u0111\xFAng trong c\u1EEDa s\u1ED5", () => {
  const s = ssd();
  s.cmds(...ADAFRUIT_INIT);
  s.cmds(33, 10, 19, 34, 2, 3);
  s.data(Uint8Array.from({ length: 40 }, (_, i) => i + 1));
  eq(s.dev.fb[2 * 128 + 10], 21);
  eq(s.dev.fb[2 * 128 + 19], 30);
  eq(s.dev.fb[3 * 128 + 10], 31);
  eq(s.dev.fb[3 * 128 + 19], 40);
  eq(s.dev.fb[2 * 128 + 9], 0, "ngo\xE0i c\u1EEDa s\u1ED5 kh\xF4ng b\u1ECB ghi");
  eq(s.dev.fb[2 * 128 + 20], 0);
});
t("SSD1306: page addressing (U8g2): B0|page, c\u1ED9t 0x00/0x10, ghi kh\xF4ng nh\u1EA3y page", () => {
  const s = ssd();
  s.cmds(175, 161, 200);
  s.cmds(179, 2, 17);
  s.data(new Uint8Array([9, 8, 7]));
  eq(s.dev.fb[3 * 128 + 18], 9, "c\u1ED9t = 0x12");
  eq(s.dev.fb[3 * 128 + 20], 7);
  s.cmds(179, 0, 16);
  s.data(new Uint8Array(130).fill(5));
  eq(s.dev.fb[4 * 128], 0, "page mode: tr\xE0n c\u1ED9t KH\xD4NG sang page 4");
});
t("SSD1306: l\u1EC7nh c\xF3 tham s\u1ED1 (0x8D,0x14 / 0xD5,0x80 / 0x81,0xCF) kh\xF4ng l\xE0m h\u1ECFng con tr\u1ECF c\u1ED9t", () => {
  const s = ssd();
  s.cmds(175, 32, 0, 33, 5, 127, 34, 0, 7);
  s.cmds(141, 20, 218, 18, 213, 128, 129, 207);
  s.data(new Uint8Array([170]));
  eq(s.dev.fb[5], 170, "byte \u0111\u1EA7u ph\u1EA3i \u1EDF c\u1ED9t 5");
});
t("SSD1306: \u0111\u1EA3o m\xE0u 0xA7 v\xE0 b\u1EADt to\xE0n b\u1ED9 0xA5", () => {
  const s = ssd();
  s.cmds(175, 161, 200, 32, 0, 33, 0, 127, 34, 0, 7);
  s.data(new Uint8Array(1024).fill(15));
  s.cmds(167);
  ok(s.frame().every((b) => b === 240), "invert");
  s.cmds(166);
  ok(s.frame().every((b) => b === 15), "normal");
  s.cmds(165);
  ok(s.frame().every((b) => b === 255), "all on");
  s.cmds(164, 174);
  ok(s.frame().every((b) => b === 0), "off");
});
t("SSD1306: l\u1EADt d\u1ECDc/ngang khi sketch d\xF9ng A0/C0 (xoay 180\xB0 so v\u1EDBi c\u1EA5u h\xECnh Adafruit)", () => {
  const s = ssd();
  s.cmds(175, 160, 192, 32, 0, 33, 0, 127, 34, 0, 7);
  const src = new Uint8Array(1024);
  src[0] = 1;
  s.data(src);
  const f = s.frame();
  eq(f[7 * 128 + 127], 128, "tr\xEAn-tr\xE1i \u2194 d\u01B0\u1EDBi-ph\u1EA3i");
});
t("SSD1306: control byte Co=1 (0x80/0xC0) \u2013 m\u1ED7i byte k\xE8m control ri\xEAng", () => {
  const s = ssd();
  s.tx(128, 175, 128, 32, 128, 0, 128, 33, 128, 3, 128, 127);
  s.tx(192, 85);
  eq(s.dev.fb[3], 85);
  ok(s.dev.on, "m\xE0n \u0111\xE3 b\u1EADt");
});
function lcd() {
  const last = {};
  const dev = new PcfLcd(0, (k, v) => {
    last[k] = v;
  });
  const BL = 8;
  const nib = (n, rs) => {
    const d = n << 4 | BL | rs;
    dev.write(d | 4);
    dev.write(d & ~4);
  };
  const send = (v, rs) => {
    nib(v >> 4, rs);
    nib(v & 15, rs);
  };
  const cmd = (v) => send(v, 0), chr = (c) => send(c.charCodeAt(0), 1);
  const init = () => {
    nib(3, 0);
    nib(3, 0);
    nib(3, 0);
    nib(2, 0);
    cmd(40);
    cmd(12);
    cmd(1);
    cmd(6);
  };
  const text = (s) => {
    for (const c of s) chr(c);
  };
  const rows = () => {
    dev.onStop();
    const v = last["lcd:0"];
    return [Buffer.from(v.l0, "hex").toString("latin1"), Buffer.from(v.l1, "hex").toString("latin1")];
  };
  return { dev, nib, send, cmd, chr, init, text, rows };
}
t('LCD1602: init 4-bit chu\u1EA9n + in "Hello" d\xF2ng 1 v\xE0 "World" d\xF2ng 2', () => {
  const l = lcd();
  l.init();
  l.text("Hello");
  l.cmd(128 | 64);
  l.text("World");
  const [a, b] = l.rows();
  eq(a, "Hello           ");
  eq(b, "World           ");
});
t("LCD1602: xo\xE1 0x01 v\xE0 v\u1EC1 \u0111\u1EA7u 0x02", () => {
  const l = lcd();
  l.init();
  l.text("ABC");
  l.cmd(1);
  l.text("Z");
  eq(l.rows()[0], "Z               ");
  l.cmd(2);
  l.text("Q");
  eq(l.rows()[0].slice(0, 2), "Q ");
});
t("LCD1602: display off (0x08) \u1EA9n n\u1ED9i dung, on (0x0C) hi\u1EC7n l\u1EA1i", () => {
  const l = lcd();
  l.init();
  l.text("Hi");
  l.cmd(8);
  eq(l.rows()[0], " ".repeat(16));
  l.cmd(12);
  eq(l.rows()[0].slice(0, 2), "Hi");
});
t("LCD1602: k\xFD t\u1EF1 sau l\u1EC7nh set cursor \u0111\xFAng c\u1ED9t (setCursor(5,0))", () => {
  const l = lcd();
  l.init();
  l.cmd(128 | 5);
  l.text("X");
  eq(l.rows()[0], "     X          ");
});
t("LCD1602: scrollDisplayLeft (0x18) d\u1ECBch c\u1EA3 m\xE0n 1 \xF4", () => {
  const l = lcd();
  l.init();
  l.text("ABCDEFGHIJKLMNOP");
  l.cmd(24);
  eq(l.rows()[0].slice(0, 4), "BCDE");
});
t("LCD1602: createChar (CGRAM 0x40) kh\xF4ng l\xE0m h\u1ECFng DDRAM; ghi m\xE3 0 hi\u1EC7n k\xFD t\u1EF1 tu\u1EF3 bi\u1EBFn", () => {
  const l = lcd();
  l.init();
  l.text("A");
  l.cmd(64);
  for (let i = 0; i < 8; i++) l.send(31, 1);
  l.cmd(128 | 1);
  l.send(0, 1);
  const [a] = l.rows();
  eq(a.charCodeAt(0), 65, "A c\xF2n nguy\xEAn");
  eq(a.charCodeAt(1), 0, "\xF4 1 = k\xFD t\u1EF1 tu\u1EF3 bi\u1EBFn #0");
});
t("LCD1602: entry mode gi\u1EA3m (0x04) ghi l\xF9i", () => {
  const l = lcd();
  l.init();
  l.cmd(4);
  l.cmd(128 | 5);
  l.text("AB");
  eq(l.rows()[0].slice(4, 6), "BA");
});
t("LCD1602: d\xF2ng 2 \u0111\u1ECBa ch\u1EC9 0x40 \u0111\u1ED9c l\u1EADp d\xF2ng 1", () => {
  const l = lcd();
  l.init();
  l.cmd(192);
  l.text("Line2");
  const [a, b] = l.rows();
  eq(a.trim(), "");
  eq(b.slice(0, 5), "Line2");
});
t("LCD1602: n\u1EEDa byte \u0111\u1EA7u (reset 8-bit 0x30 \xD73) kh\xF4ng in k\xFD t\u1EF1 r\xE1c", () => {
  const l = lcd();
  l.nib(3, 0);
  l.nib(3, 0);
  l.nib(3, 0);
  l.nib(2, 0);
  l.cmd(40);
  l.cmd(12);
  eq(l.rows()[0], " ".repeat(16));
});
function pcd() {
  const last = {};
  const dev = new Pcd8544(0, (k, v) => {
    last[k] = v;
  }, 10, 9);
  const cmd = (v) => dev.onByte(v, 0), dat = (v) => dev.onByte(v, 1);
  return { dev, cmd, dat, frame: () => {
    dev.flush();
    return unhex(last["pcd:0"]);
  } };
}
t("PCD8544: Adafruit display(): v\u1EDBi m\u1ED7i bank g\u1EEDi Y=0x40|b, X=0x80, 84 byte \u2192 fb[b*84+x]", () => {
  const p = pcd();
  p.cmd(33);
  p.cmd(191);
  p.cmd(4);
  p.cmd(20);
  p.cmd(32);
  p.cmd(12);
  const src = Uint8Array.from({ length: 504 }, (_, i) => i * 5 + 1 & 255);
  for (let b = 0; b < 6; b++) {
    p.cmd(64 | b);
    p.cmd(128);
    for (let x = 0; x < 84; x++) p.dat(src[b * 84 + x]);
  }
  const f = p.frame();
  for (let i = 0; i < 504; i++) if (f[i] !== src[i]) throw new Error(`fb[${i}] ${f[i]} != ${src[i]} (bank ${Math.floor(i / 84)} col ${i % 84})`);
});
t("PCD8544: \u0111\u1EB7t X=0x80|20, Y=0x40|3 r\u1ED3i ghi \u2192 fb[3*84+20]; ghi tr\xE0n h\xE0ng sang bank k\u1EBF", () => {
  const p = pcd();
  p.cmd(32);
  p.cmd(12);
  p.cmd(64 | 3);
  p.cmd(128 | 20);
  p.dat(170);
  const f = p.frame();
  eq(f[3 * 84 + 20], 170);
  p.cmd(64 | 3);
  p.cmd(128 | 83);
  p.dat(1);
  p.dat(2);
  const g = p.frame();
  eq(g[3 * 84 + 83], 1);
  eq(g[4 * 84 + 0], 2, "tr\xE0n \u2192 bank 4 c\u1ED9t 0");
});
t("PCD8544: l\u1EC7nh m\u1EDF r\u1ED9ng H=1 (Vop 0xB0|\u2026) kh\xF4ng b\u1ECB hi\u1EC3u l\xE0 \u0111\u1ECBa ch\u1EC9 X", () => {
  const p = pcd();
  p.cmd(33);
  p.cmd(184);
  p.cmd(32);
  p.cmd(12);
  p.dat(7);
  eq(p.frame()[0], 7, "ghi t\u1EA1i c\u1ED9t 0 (Vop kh\xF4ng \u0111\u1ED5i con tr\u1ECF)");
});
t("PCD8544: ch\u1EBF \u0111\u1ED9 \u0111\u1EA3o (0x0D) v\xE0 blank (0x08) v\xE0 all-on (0x09)", () => {
  const p = pcd();
  p.cmd(32);
  p.cmd(12);
  p.dat(15);
  p.cmd(13);
  eq(p.frame()[0], 240, "inverse");
  p.cmd(8);
  eq(p.frame()[0], 0, "blank");
  p.cmd(9);
  eq(p.frame()[0], 255, "all on");
});
function mtx() {
  const last = {};
  const dev = new Max7219(0, (k, v) => {
    last[k] = v;
  }, 10);
  const frame = (reg, val) => {
    dev.onByte(reg);
    dev.onByte(val);
    dev.onCs(1);
  };
  return { dev, frame, rows: () => last["mtx:0"] };
}
t("MAX7219: sau khi c\u1EA5p ngu\u1ED3n \u1EDF ch\u1EBF \u0111\u1ED9 shutdown \u2192 kh\xF4ng hi\u1EC3n th\u1ECB cho t\u1EDBi khi g\u1EEDi 0x0C,1", () => {
  const m = mtx();
  m.frame(1, 255);
  m.frame(2, 129);
  ok(m.rows().every((r) => r === 0), "ph\u1EA3i t\u1ED1i");
  m.frame(12, 1);
  eq(m.rows()[0], 255);
  eq(m.rows()[1], 129);
});
t("MAX7219: display-test 0x0F,1 s\xE1ng h\u1EBFt; 0x0F,0 tr\u1EDF l\u1EA1i \u1EA3nh c\u0169", () => {
  const m = mtx();
  m.frame(12, 1);
  m.frame(1, 24);
  m.frame(15, 1);
  ok(m.rows().every((r) => r === 255), "all on");
  m.frame(15, 0);
  eq(m.rows()[0], 24);
});
t("MAX7219: scan limit 0x0B,3 ch\u1EC9 hi\u1EC7n 4 h\xE0ng \u0111\u1EA7u", () => {
  const m = mtx();
  m.frame(12, 1);
  for (let r = 1; r <= 8; r++) m.frame(r, 255);
  m.frame(11, 3);
  eq(m.rows().filter((x) => x === 255).length, 4);
});
t("MAX7219: khung d\xE0i h\u01A1n 16 bit (chu\u1ED7i nhi\u1EC1u module): ch\u1EC9 16 bit CU\u1ED0I \u0111\u01B0\u1EE3c ch\u1ED1t", () => {
  const m = mtx();
  m.frame(12, 1);
  m.dev.onByte(1);
  m.dev.onByte(170);
  m.dev.onByte(1);
  m.dev.onByte(85);
  m.dev.onCs(1);
  eq(m.rows()[0], 85);
});
t("MAX7219: CS kh\xF4ng l\xEAn cao th\xEC ch\u01B0a ch\u1ED1t (khung d\u1EDF dang b\u1ECB hu\u1EF7)", () => {
  const m = mtx();
  m.frame(12, 1);
  m.dev.onByte(1);
  m.dev.onCs(1);
  eq(m.rows()[0], 0, "ch\u01B0a \u0111\u1EE7 16 bit");
});
function tft(w, h) {
  const last = {};
  const dev = new St7735(0, (k, v) => {
    last[k] = v;
  }, 10, 9, w, h);
  const cmd = (c, ...a) => {
    dev.onByte(c, 0);
    for (const b of a) dev.onByte(b, 1);
  };
  const win = (x0, y0, x1, y1) => {
    cmd(42, x0 >> 8, x0 & 255, x1 >> 8, x1 & 255);
    cmd(43, y0 >> 8, y0 & 255, y1 >> 8, y1 & 255);
    cmd(44);
  };
  const px = (c) => {
    dev.onByte(c >> 8, 1);
    dev.onByte(c & 255, 1);
  };
  return { dev, cmd, win, px };
}
t("ST7735 rot0 (MADCTL 0xC0): pixel logic (3,5) n\u1EB1m \u0111\xFAng (3,5) tr\xEAn module", () => {
  const s = tft(128, 160);
  s.cmd(54, 192);
  s.win(3, 5, 3, 5);
  s.px(63488);
  eq(s.dev.fb[5 * 128 + 3], 63488);
});
t("ST7735: t\xF4 \u0111\u1EA7y c\u1EEDa s\u1ED5 10\xD74 \u0111\xFAng s\u1ED1 pixel v\xE0 th\u1EE9 t\u1EF1 h\xE0ng tr\u01B0\u1EDBc", () => {
  const s = tft(128, 160);
  s.cmd(54, 192);
  s.win(20, 30, 29, 33);
  for (let i = 0; i < 40; i++) s.px(31 + i);
  eq(s.dev.fb[30 * 128 + 20], 31);
  eq(s.dev.fb[30 * 128 + 29], 31 + 9);
  eq(s.dev.fb[31 * 128 + 20], 31 + 10);
  eq(s.dev.fb[33 * 128 + 29], 31 + 39);
  eq(s.dev.fb[34 * 128 + 20], 0, "ngo\xE0i c\u1EEDa s\u1ED5");
});
t("ST7735 rot1 (MADCTL 0xA0, landscape 160\xD7128): x t\u1EDBi 159 KH\xD4NG qu\u1EA5n v\xF2ng; module v\u1EADt l\xFD xoay 90\xB0", () => {
  const s = tft(128, 160);
  s.cmd(54, 160);
  s.win(150, 10, 150, 10);
  s.px(2016);
  eq(s.dev.fb[150 * 128 + 117], 2016);
  let n = 0;
  for (const v of s.dev.fb) if (v) n++;
  eq(n, 1, "ch\u1EC9 1 pixel \u0111\u01B0\u1EE3c ghi");
});
t("ST7735: to\u1EA1 \u0111\u1ED9 v\u01B0\u1EE3t ngo\xE0i m\xE0n b\u1ECB c\u1EAFt, kh\xF4ng ghi \u0111\xE8 v\xF2ng sang d\xF2ng \u0111\u1EA7u", () => {
  const s = tft(128, 160);
  s.cmd(54, 192);
  s.win(126, 0, 129, 0);
  for (let i = 0; i < 4; i++) s.px(65535);
  let n = 0;
  for (const v of s.dev.fb) if (v) n++;
  eq(n, 2, "ch\u1EC9 2 pixel n\u1EB1m trong 128 c\u1ED9t");
});
t("ILI9341 rot0 (MADCTL 0x48): (7,9) \u2192 (7,9) ; rot3 (0xE8): xoay -90\xB0 \u0111\xFAng c\xF4ng th\u1EE9c", () => {
  const a = tft(240, 320);
  a.cmd(54, 72);
  a.win(7, 9, 7, 9);
  a.px(4660);
  eq(a.dev.fb[9 * 240 + 7], 4660);
  const b = tft(240, 320);
  b.cmd(54, 232);
  b.win(7, 9, 7, 9);
  b.px(4660);
  eq(b.dev.fb[(319 - 7) * 240 + 9], 4660);
});
t("ILI9341 rot1 (MADCTL 0x28): landscape 320\xD7240 ghi \u0111\u01B0\u1EE3c x=300", () => {
  const s = tft(240, 320);
  s.cmd(54, 40);
  s.win(300, 5, 300, 5);
  s.px(48879);
  let n = 0;
  for (const v of s.dev.fb) if (v) n++;
  eq(n, 1);
});
t("ILI9341: th\u1EE9 t\u1EF1 m\xE0u \u2014 bit BGR=1 (0x08) hi\u1EC3n th\u1ECB \u0111\xFAng; thi\u1EBFu bit th\xEC \u0111\u1ECF\u2194xanh \u0111\u1ED5i ch\u1ED7", () => {
  const a = tft(240, 320);
  a.cmd(54, 72);
  a.win(0, 0, 0, 0);
  a.px(63488);
  eq(a.dev.fb[0], 63488);
  const b = tft(240, 320);
  b.cmd(54, 64);
  b.win(0, 0, 0, 0);
  b.px(63488);
  eq(b.dev.fb[0], 31);
});
var US2 = 16;
var Bus = class {
  now = 0;
  q = [];
  slave = null;
  // mức slave đang kéo (null = thả)
  master = null;
  // mức master đang kéo (null = thả)
  log = [];
  // [thời điểm, mức đường dây]
  clock = (cb, c) => {
    this.q.push({ at: this.now + c, cb });
    this.q.sort((a, b) => a.at - b.at);
  };
  drv = (l) => {
    this.slave = l;
    this.sample();
  };
  level() {
    return this.master === 0 || this.slave === 0 ? 0 : 1;
  }
  sample() {
    const l = this.level();
    if (!this.log.length || this.log[this.log.length - 1][1] !== l) this.log.push([this.now, l]);
  }
  setMaster(l) {
    this.master = l;
    this.sample();
  }
  advance(cyc) {
    const end = this.now + cyc;
    while (this.q.length && this.q[0].at <= end) {
      const e = this.q.shift();
      this.now = e.at;
      e.cb();
      this.sample();
    }
    this.now = end;
  }
};
t("DHT22: g\xF3i 40 bit \u0111\xFAng: \u1EA9m\xD710, nhi\u1EC7t\xD710, checksum; nhi\u1EC7t \u0111\u1ED9 \xE2m d\xF9ng bit d\u1EA5u", () => {
  for (const [temp, hum] of [[25.3, 61.7], [-5.5, 40], [80, 100], [0, 0]]) {
    const bus = new Bus();
    const dev = new Dht22(4, () => ({ t: temp, h: hum }), bus.drv, bus.clock);
    bus.setMaster(0);
    dev.onEdge(0, bus.now);
    bus.advance(1200 * US2);
    bus.setMaster(null);
    bus.log.length = 0;
    const t0 = bus.now;
    dev.onEdge(1, bus.now);
    bus.advance(6e3 * US2);
    const hi = [];
    for (let i = 0; i < bus.log.length - 1; i++) if (bus.log[i][1] === 1) hi.push((bus.log[i + 1][0] - bus.log[i][0]) / US2);
    const r = hi.findIndex((d) => d > 75);
    ok(r >= 0 && hi.length >= r + 41, `ch\u1EC9 c\xF3 ${hi.length} xung cao`);
    void t0;
    const bits = hi.slice(r + 1, r + 41).map((d) => d > 50 ? 1 : 0);
    const byte = (k) => bits.slice(k * 8, k * 8 + 8).reduce((a, b) => a << 1 | b, 0);
    const H = byte(0) << 8 | byte(1), T = byte(2) << 8 | byte(3);
    eq(H, Math.round(hum * 10), `\u1EA9m @${temp}/${hum}`);
    eq(T & 32768 ? -(T & 32767) : T, Math.round(temp * 10), `nhi\u1EC7t @${temp}`);
    eq(byte(4), byte(0) + byte(1) + byte(2) + byte(3) & 255, "checksum");
  }
});
t("DHT22: xung start < 0.8ms (nhi\u1EC5u) kh\xF4ng k\xEDch ho\u1EA1t ph\u1EA3n h\u1ED3i", () => {
  const bus = new Bus();
  const dev = new Dht22(4, () => ({ t: 20, h: 50 }), bus.drv, bus.clock);
  bus.setMaster(0);
  dev.onEdge(0, bus.now);
  bus.advance(300 * US2);
  bus.setMaster(null);
  bus.log.length = 0;
  dev.onEdge(1, bus.now);
  bus.advance(6e3 * US2);
  eq(bus.log.length, 0);
});
t("HC-SR04: ECHO cao \u0111\xFAng c\u1EF1 ly\xD758\xB5s sau ~300\xB5s (\u0111o 12cm, 100cm, 400cm; k\u1EB9p 2..400)", () => {
  for (const [cm, want] of [[12, 12], [100, 100], [400, 400], [1, 2], [900, 400]]) {
    const bus = new Bus();
    const dev = new Hcsr04(7, 8, () => cm, bus.drv, bus.clock);
    bus.log.length = 0;
    dev.onEdge(7, 1, bus.now);
    bus.advance(12 * US2);
    dev.onEdge(7, 0, bus.now);
    const t0 = bus.now;
    bus.advance(3e4 * US2);
    const rise = bus.log.find((e) => e[1] === 1), fall = bus.log.find((e, i) => i > 0 && e[1] === 0 && bus.log[i - 1][1] === 1);
    ok(rise && fall, "kh\xF4ng c\xF3 xung echo");
    const us = (fall[0] - rise[0]) / US2;
    ok(Math.abs(us / 58 - want) < 0.6, `echo ${us.toFixed(0)}\xB5s \u2192 ${(us / 58).toFixed(1)}cm, c\u1EA7n ${want}cm`);
    ok(Math.abs((rise[0] - t0) / US2 - 300) < 5, "tr\u1EC5 ph\xE1t ~300\xB5s");
  }
});
t("HC-SR04: xung TRIG < 8\xB5s b\u1ECB b\u1ECF qua", () => {
  const bus = new Bus();
  const dev = new Hcsr04(7, 8, () => 50, bus.drv, bus.clock);
  bus.log.length = 0;
  dev.onEdge(7, 1, bus.now);
  bus.advance(3 * US2);
  dev.onEdge(7, 0, bus.now);
  bus.advance(3e4 * US2);
  eq(bus.log.length, 0);
});
function oneWire(bus, dev) {
  const edge = (v) => dev.onEdge(v, bus.now);
  const low = (us) => {
    bus.setMaster(0);
    edge(0);
    bus.advance(us * US2);
  };
  const rel = () => {
    bus.setMaster(null);
    edge(1);
  };
  const reset = () => {
    low(480);
    rel();
    bus.advance(70 * US2);
    const present = bus.level() === 0;
    bus.advance(410 * US2);
    return present;
  };
  const w1 = () => {
    low(10);
    rel();
    bus.advance(55 * US2);
  };
  const w0 = () => {
    low(65);
    rel();
    bus.advance(5 * US2);
  };
  const write = (b) => {
    for (let i = 0; i < 8; i++) b >> i & 1 ? w1() : w0();
  };
  const rbit = () => {
    low(3);
    rel();
    bus.advance(10 * US2);
    const v = bus.level();
    bus.advance(53 * US2);
    return v;
  };
  const read = () => {
    let v = 0;
    for (let i = 0; i < 8; i++) v |= rbit() << i;
    return v;
  };
  return { reset, write, read };
}
function ds18(temp) {
  const bus = new Bus();
  const dev = new Ds18b20(5, () => temp, bus.drv, bus.clock);
  return { bus, ow: oneWire(bus, dev) };
}
function readTemp(temp) {
  const { ow } = ds18(temp);
  ok(ow.reset(), "kh\xF4ng c\xF3 xung presence");
  ow.write(204);
  ow.write(68);
  ok(ow.reset(), "presence l\u1EA7n 2");
  ow.write(204);
  ow.write(190);
  const pad = Array.from({ length: 9 }, () => ow.read());
  return pad;
}
t("DS18B20: reset \u2192 presence; 0xCC 0x44 0xCC 0xBE \u2192 scratchpad 9 byte, CRC8 \u0111\xFAng, 25.0625\xB0C", () => {
  const pad = readTemp(25.0625);
  let raw = pad[1] << 8 | pad[0];
  if (raw & 32768) raw -= 65536;
  eq(raw / 16, 25.0625);
  let crc = 0;
  for (const b of pad.slice(0, 8)) {
    let x = b ^ crc;
    for (let i = 0; i < 8; i++) x = x & 1 ? x >> 1 ^ 140 : x >> 1;
    crc = x;
  }
  eq(pad[8], crc, "CRC8");
  eq(pad[4], 127, "c\u1EA5u h\xECnh 12-bit");
});
t("DS18B20: nhi\u1EC7t \u0111\u1ED9 \xE2m (\u221210.125\xB0C) m\xE3 ho\xE1 b\xF9 2 \u0111\xFAng", () => {
  const pad = readTemp(-10.125);
  let raw = pad[1] << 8 | pad[0];
  if (raw & 32768) raw -= 65536;
  eq(raw / 16, -10.125);
});
t("DS18B20: 85\xB0C \u1EDF v\xE0i gi\xE1 tr\u1ECB bi\xEAn (0, 100, 125) \u0111\u1ECDc l\u1EA1i \u0111\xFAng", () => {
  for (const tc of [0, 100, 125, -55]) {
    const pad = readTemp(tc);
    let raw = pad[1] << 8 | pad[0];
    if (raw & 32768) raw -= 65536;
    eq(raw / 16, tc, `T=${tc}`);
  }
});
function tm() {
  const out = {};
  let dioDrive = null;
  const dev = new Tm1637(2, 3, 0, (k, v) => {
    out[k] = v;
  }, (l) => {
    dioDrive = l;
  });
  let clk = 1, dio = 1;
  const setClk = (v) => {
    clk = v;
    dev.onEdge(2, v);
  };
  const setDio = (v) => {
    dio = v;
    dev.onEdge(3, v);
  };
  void clk;
  void dio;
  const start = () => {
    setDio(1);
    setClk(1);
    setDio(0);
  };
  const stop = () => {
    setClk(0);
    setDio(0);
    setClk(1);
    setDio(1);
  };
  const byte = (b) => {
    for (let i = 0; i < 8; i++) {
      setClk(0);
      setDio(b >> i & 1);
      setClk(1);
    }
    setClk(0);
    setDio(1);
    setClk(1);
    const ack = dioDrive === 0;
    setClk(0);
    return ack;
  };
  return { dev, out, start, stop, byte };
}
t("TM1637: chu\u1ED7i 0x40 / 0xC0+4 digit / 0x88 \u2192 4 digit \u0111\xFAng, m\u1ED7i byte c\xF3 ACK", () => {
  const x = tm();
  x.start();
  ok(x.byte(64), "ack 0x40");
  x.stop();
  x.start();
  ok(x.byte(192), "ack 0xC0");
  for (const d of [63, 6, 91, 79]) ok(x.byte(d), `ack ${d}`);
  x.stop();
  x.start();
  ok(x.byte(136 | 7), "ack 0x8F");
  x.stop();
  eq(JSON.stringify(Array.from(x.dev.digits.slice(0, 4))), JSON.stringify([63, 6, 91, 79]));
});
t("TM1637: \u0111\u1ECBa ch\u1EC9 b\u1EAFt \u0111\u1EA7u 0xC2 ghi t\u1EEB digit th\u1EE9 3", () => {
  const x = tm();
  x.start();
  x.byte(64);
  x.stop();
  x.start();
  x.byte(194);
  x.byte(127);
  x.byte(111);
  x.stop();
  eq(x.dev.digits[2], 127);
  eq(x.dev.digits[3], 111);
  eq(x.dev.digits[0], 0);
});
t("HX711: 25 xung SCK \u2192 24 bit MSB tr\u01B0\u1EDBc, gi\xE1 tr\u1ECB = kh\u1ED1i l\u01B0\u1EE3ng \xD7 h\u1EC7 s\u1ED1, h\u1ED7 tr\u1EE3 s\u1ED1 \xE2m (b\xF9 2)", () => {
  for (const grams of [0, 100, 2500, -300]) {
    let dt = 0;
    const out = {};
    const dev = new Hx711(6, 7, () => grams, 0, (k, v2) => {
      out[k] = v2;
    }, (l) => {
      dt = l ?? 1;
    });
    ok(dt === 0, "DT ph\u1EA3i th\u1EA5p khi s\u1EB5n s\xE0ng");
    let v = 0;
    for (let i = 0; i < 24; i++) {
      dev.onEdge(6, 1);
      v = v << 1 | dt;
      dev.onEdge(6, 0);
    }
    dev.onEdge(6, 1);
    dev.onEdge(6, 0);
    if (v & 8388608) v -= 16777216;
    ok(Math.abs(v - Math.round(grams * 838.86)) <= 1, `raw ${v} \u2260 ${Math.round(grams * 838.86)} @${grams}g`);
    eq(out["hx:0"], v, "s\u1EF1 ki\u1EC7n ph\xE1t ra");
  }
});
console.log(`
IoT device tests: ${pass} pass, ${fail} fail`);
if (fail) {
  console.log("\nFAILURES:\n  - " + failures.join("\n  - "));
  process.exit(1);
}
