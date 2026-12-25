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
      const ctx2 = cv.getContext("2d");
      const img = tftImageData(hex2, 240, 320);
      if (ctx2 && img) ctx2.putImageData(img, 0, 0);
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
var Ws2812 = class _Ws2812 {
  tRise = -1;
  tFall = -1;
  highs = [];
  gpio;
  n;
  idx;
  emit;
  constructor(gpio, n, idx, emit) {
    this.gpio = gpio;
    this.n = n;
    this.idx = idx;
    this.emit = emit;
  }
  onEdge(v, cyc) {
    if (v === 1) {
      if (this.tFall >= 0 && cyc - this.tFall >= 800) this.highs = [];
      this.tRise = cyc;
    } else {
      this.tFall = cyc;
      if (this.tRise < 0) return;
      this.highs.push(cyc - this.tRise);
      this.tRise = -1;
      if (this.highs.length >= this.n * 24) this.finish();
    }
  }
  flush(cyc) {
    if (this.highs.length >= 24 && this.tFall >= 0 && cyc - this.tFall >= 800) this.finish();
  }
  finish() {
    const s = [...this.highs].sort((a, b) => a - b);
    let thr = 13, best = 0;
    for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best) {
      best = s[i] - s[i - 1];
      thr = (s[i] + s[i - 1]) / 2;
    }
    if (best < Math.max(1.5, s[s.length - 1] * 0.3)) thr = 13;
    const bits = this.highs.map((h) => h >= thr ? 1 : 0);
    this.emit(`ws:${this.idx}`, _Ws2812.colors(bits));
    this.highs = [];
  }
  static colors(bits) {
    const out = [];
    for (let i = 0; i + 23 < bits.length; i += 24) {
      let v = 0;
      for (let b = 0; b < 24; b++) v = v << 1 | bits[i + b];
      const g = v >> 16 & 255, r = v >> 8 & 255, bl = v & 255;
      out.push(r << 16 | g << 8 | bl);
    }
    return out;
  }
};
var US = 16;
function necSend(code, drv, clock) {
  const seq = [[0, 9e3], [1, 4500]];
  for (let i = 0; i < 32; i++) seq.push([0, 562], [1, code >>> i & 1 ? 1687 : 562]);
  seq.push([0, 562]);
  let at = 0;
  for (const [lvl, us] of seq) {
    const l = lvl;
    if (at === 0) drv(l);
    else clock(() => drv(l), at * US);
    at += us;
  }
  clock(() => drv(1), at * US);
}
var Ds1302 = class {
  regs = new Uint8Array(32);
  // SEC MIN HR DATE MON DOW YEAR WP (BCD); 8..31 = RAM 31 byte
  bits = -1;
  // bits đã nhận trong frame; -1 = CE thấp
  cmd = 0;
  tx = 0;
  rd = false;
  wbyte = 0;
  wcount = 0;
  // số byte dữ liệu đã xử lý (burst)
  wroteTime = false;
  offset = 0;
  // ms: giờ RTC = now() + offset
  clk;
  io;
  ce;
  drv;
  ioLvl;
  now;
  constructor(clk, io, ce, drv, ioLvl, now = () => Date.now()) {
    this.clk = clk;
    this.io = io;
    this.ce = ce;
    this.drv = drv;
    this.ioLvl = ioLvl;
    this.now = now;
    this.refresh();
  }
  /** Đặt giờ RTC (chạy tiếp từ mốc này). */
  setTime(d) {
    this.offset = d.getTime() - this.now();
    this.refresh();
  }
  get halted() {
    return (this.regs[0] & 128) !== 0;
  }
  refresh() {
    if (this.halted) return;
    const d = new Date(this.now() + this.offset), bcd = (n) => (n / 10 | 0) << 4 | n % 10;
    this.regs[0] = bcd(d.getSeconds());
    this.regs[1] = bcd(d.getMinutes());
    this.regs[2] = bcd(d.getHours());
    this.regs[3] = bcd(d.getDate());
    this.regs[4] = bcd(d.getMonth() + 1);
    this.regs[5] = d.getDay() + 1;
    this.regs[6] = bcd(d.getFullYear() % 100);
  }
  addrOf() {
    return this.cmd >> 1 & 31;
  }
  reg(i) {
    if (i <= 6) this.refresh();
    return this.regs[i];
  }
  commitTime() {
    const u = (b) => (b >> 4) * 10 + (b & 15), r = this.regs;
    const d = new Date(2e3 + u(r[6]), Math.max(0, u(r[4] & 31) - 1), Math.max(1, u(r[3] & 63)), u(r[2] & 63), u(r[1] & 127), u(r[0] & 127));
    this.offset = d.getTime() - this.now();
  }
  writeReg(i, v) {
    if (i === 7) {
      this.regs[7] = v;
      return;
    }
    if ((this.regs[7] & 128) !== 0) return;
    this.regs[i] = v;
    if (i <= 6) this.wroteTime = true;
  }
  onEdge(pin, dir) {
    if (pin === this.ce) {
      if (dir) {
        this.bits = 0;
        this.cmd = 0;
        this.tx = 0;
        this.rd = false;
        this.wcount = 0;
      } else {
        this.bits = -1;
        this.drv(null);
        if (this.wroteTime) {
          this.wroteTime = false;
          this.commitTime();
        }
      }
      return;
    }
    if (this.bits < 0) return;
    if (!dir) {
      if (this.rd && this.bits >= 8) {
        const a = this.addrOf(), burst = a === 31, ram = (this.cmd & 64) !== 0;
        const i = burst ? ram ? 8 + this.wcount : this.wcount : ram ? 8 + a : a;
        const inRange = burst ? this.wcount < (ram ? 31 : 8) : i < 32;
        this.drv(inRange ? this.reg(i) >> this.tx & 1 : 1);
        if (++this.tx === 8) {
          this.tx = 0;
          this.wcount++;
        }
      }
      return;
    }
    const b = this.ioLvl();
    if (this.bits < 8) {
      this.cmd |= b << this.bits;
      this.bits++;
      if (this.bits === 8) {
        this.rd = (this.cmd & 1) !== 0;
        this.wbyte = 0;
        this.tx = 0;
        this.wcount = 0;
      }
      return;
    }
    if (this.rd) {
      this.bits++;
      return;
    }
    if (this.addrOf() !== 31 && this.wcount >= 1) return;
    this.wbyte |= b << (this.bits - 8) % 8;
    this.bits++;
    if ((this.bits - 8) % 8 === 0) {
      const a = this.addrOf(), burst = a === 31, ram = (this.cmd & 64) !== 0;
      const i = burst ? ram ? 8 + this.wcount : this.wcount : ram ? 8 + a : a;
      if (i < 32 && (!burst || this.wcount < (ram ? 31 : 8))) this.writeReg(i, this.wbyte);
      this.wbyte = 0;
      this.wcount++;
    }
  }
};
var GpsUart = class {
  buf;
  pos = 0;
  idle = 0;
  tx;
  drv;
  clock;
  constructor(tx, msg, drv, clock) {
    this.tx = tx;
    this.drv = drv;
    this.clock = clock;
    this.buf = Array.from(msg).map((c) => c.charCodeAt(0));
    this.drv(1);
    this.clock(() => this.tick(), 1667);
  }
  bitAt(pos) {
    const byte = pos / 10 | 0, bit = pos % 10;
    if (byte >= this.buf.length) return 1;
    if (bit === 0) return 0;
    if (bit === 9) return 1;
    return this.buf[byte] >> bit - 1 & 1;
  }
  tick() {
    let lvl;
    if (this.pos < this.buf.length * 10) lvl = this.bitAt(this.pos++);
    else if (this.idle > 0) {
      this.idle--;
      lvl = 1;
    } else {
      this.pos = 0;
      this.idle = 9600;
      lvl = this.bitAt(this.pos++);
    }
    this.drv(lvl);
    this.clock(() => this.tick(), 1667);
  }
};
var Hc05 = class {
  rbits = -1;
  racc = 0;
  rgen = 0;
  // chống rxTick cũ của frame trước
  prev = -1;
  // byte trước — phát hiện cặp '\r\n'
  tbuf = new Uint8Array(0);
  tpos = 0;
  rx;
  tx;
  drv;
  rxLvl;
  clock;
  constructor(rx, tx, drv, rxLvl, clock) {
    this.rx = rx;
    this.tx = tx;
    this.drv = drv;
    this.rxLvl = rxLvl;
    this.clock = clock;
  }
  onEdge(pin, dir) {
    if (pin !== this.rx || dir || this.rbits >= 0) return;
    this.racc = 0;
    this.rbits = 0;
    const g = ++this.rgen;
    this.clock(() => this.rxTick(g), 2500);
  }
  rxTick(g) {
    if (g !== this.rgen || this.rbits < 0) return;
    const bit = this.rxLvl();
    this.racc |= bit << this.rbits++;
    if (this.rbits < 8) {
      this.clock(() => this.rxTick(g), 1667);
      return;
    }
    this.rbits = -1;
    const eol = this.prev === 13 && this.racc === 10;
    this.prev = this.racc;
    if (eol && this.tpos >= this.tbuf.length * 10) {
      this.tbuf = Uint8Array.from([79, 75, 13, 10]);
      this.tpos = 0;
      this.clock(() => this.txTick(), 5e3);
    }
  }
  txTick() {
    if (this.tpos >= this.tbuf.length * 10) return;
    const byte = this.tpos / 10 | 0, bit = this.tpos % 10;
    this.drv(bit === 0 ? 0 : bit === 9 ? 1 : this.tbuf[byte] >> bit - 1 & 1);
    this.tpos++;
    this.clock(() => this.txTick(), 1667);
    if (this.tpos === this.tbuf.length * 10) this.drv(1);
  }
};
var Microsd = class {
  st = 0;
  // 0 idle, 1..5 arg/crc, 6 chờ FE, 7 nhận data
  cmd = 0;
  arg = 0;
  resp = [];
  rpos = 0;
  ready = false;
  cs;
  constructor(cs) {
    this.cs = cs;
  }
  push(b) {
    if (this.resp.length < 520) this.resp.push(b & 255);
  }
  cmdDone() {
    const a = this.arg >>> 0;
    this.resp = [];
    this.rpos = 0;
    switch (this.cmd) {
      case 0:
        this.push(1);
        this.ready = false;
        break;
      // GO_IDLE
      case 8:
        this.push(1);
        this.push(0);
        this.push(0);
        this.push(a >>> 8 & 255);
        this.push(a & 255);
        break;
      case 55:
        this.push(this.ready ? 0 : 1);
        break;
      // APP_CMD
      case 41:
        this.push(0);
        this.ready = true;
        break;
      // ACMD41
      case 58:
        this.push(0);
        this.push(192);
        this.push(255);
        this.push(128);
        this.push(0);
        break;
      // OCR
      case 16:
        this.push(0);
        break;
      // SET_BLOCKLEN
      case 17:
        this.push(0);
        this.push(254);
        for (let i = 0; i < 512; i++) this.push((i ^ a >>> 9) & 255);
        this.push(255);
        this.push(255);
        break;
      case 24:
        this.push(0);
        this.st = 6;
        break;
      // WRITE_BLOCK
      default:
        this.push(5);
        break;
    }
    if (this.st !== 6) this.st = 0;
  }
  onByte(v) {
    const b = v & 255;
    if (this.rpos < this.resp.length) return this.resp[this.rpos++];
    switch (this.st) {
      case 0:
        if (b === 255) return 255;
        this.cmd = b & 63;
        this.arg = 0;
        this.st = 1;
        this.resp = [];
        this.rpos = 0;
        return 255;
      case 1:
      case 2:
      case 3:
      case 4:
        this.arg = this.arg * 256 + b >>> 0;
        this.st++;
        return 255;
      case 5:
        this.cmdDone();
        return 255;
      case 6:
        if (b === 254) {
          this.st = 7;
          this.arg = 514;
        }
        return 255;
      case 7:
        if (--this.arg === 0) {
          this.st = 0;
          return 5;
        }
        return 255;
      default:
        this.st = 0;
        return 255;
    }
  }
};
var Epd29 = class _Epd29 {
  static W = 16;
  static H = 296;
  fb = new Uint8Array(_Epd29.W * _Epd29.H).fill(255);
  argn = 0;
  cur = 0;
  av = [];
  cx = 0;
  cy = 0;
  xe = _Epd29.W - 1;
  wram = false;
  dirty = false;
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
  argCount(cmd) {
    switch (cmd) {
      case 1:
        return 3;
      case 17:
        return 1;
      case 68:
        return 2;
      case 69:
        return 4;
      case 78:
        return 1;
      case 79:
        return 2;
      case 33:
        return 2;
      case 34:
        return 1;
      case 60:
        return 1;
      case 24:
        return 1;
      case 44:
        return 1;
      case 55:
        return 10;
      case 50:
        return 153;
      case 63:
        return 1;
      case 3:
        return 1;
      case 12:
        return 2;
      case 16:
        return 1;
      default:
        return 0;
    }
  }
  apply() {
    switch (this.cur) {
      case 68:
        this.xe = this.av[1] < _Epd29.W ? this.av[1] : _Epd29.W - 1;
        break;
      case 78:
        this.cx = this.av[0] < _Epd29.W ? this.av[0] : _Epd29.W - 1;
        break;
      case 79:
        this.cy = (this.av[0] | this.av[1] << 8) % _Epd29.H;
        break;
    }
  }
  onByte(v, dc) {
    const b = v & 255;
    if (dc === 0) {
      this.cur = b;
      this.argn = this.argCount(b);
      this.av = [];
      this.wram = b === 36 || b === 38;
      if (b === 18) {
        this.fb.fill(255);
        this.cx = 0;
        this.cy = 0;
        this.xe = _Epd29.W - 1;
      }
      return 0;
    }
    if (this.wram && this.argn <= 0) {
      if (this.cx < _Epd29.W && this.cy < _Epd29.H) {
        this.fb[this.cy * _Epd29.W + this.cx] = b;
        this.dirty = true;
      }
      if (++this.cx > this.xe) {
        this.cx = 0;
        this.cy = (this.cy + 1) % _Epd29.H;
      }
      return 0;
    }
    if (this.argn > 0) {
      if (this.av.length < 8) this.av.push(b);
      if (--this.argn === 0) this.apply();
    }
    return 0;
  }
  onCs(level) {
    if (level === 1 && this.dirty) {
      this.dirty = false;
      this.emit(`epd:${this.idx}`, toHex(this.fb));
    }
  }
};

// scripts/iot-devs2.test.ts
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
function rtc(start) {
  let now = start.getTime();
  let io = 1;
  let slave = null;
  const dev = new Ds1302(2, 3, 4, (l) => {
    slave = l;
  }, () => io, () => now);
  const line = () => slave === null ? 1 : slave;
  const clk = (v) => dev.onEdge(2, v);
  const writeByte = (b) => {
    for (let i = 0; i < 8; i++) {
      io = b >> i & 1;
      clk(1);
      clk(0);
    }
  };
  const readByte = () => {
    let v = 0;
    for (let i = 0; i < 8; i++) {
      v |= line() << i;
      clk(1);
      clk(0);
    }
    return v;
  };
  const begin = () => {
    dev.onEdge(4, 1);
  };
  const end = () => {
    dev.onEdge(4, 0);
    io = 1;
  };
  const wr = (addr, v, ram = false) => {
    begin();
    writeByte(128 | (ram ? 64 : 0) | addr << 1);
    writeByte(v);
    end();
  };
  const rd = (addr, ram = false) => {
    begin();
    writeByte(129 | (ram ? 64 : 0) | addr << 1);
    const v = readByte();
    end();
    return v;
  };
  const burst = (n) => {
    begin();
    writeByte(191);
    const a = [];
    for (let i = 0; i < n; i++) a.push(readByte());
    end();
    return a;
  };
  return { dev, wr, rd, burst, adv: (s) => {
    now += s * 1e3;
  } };
}
var bcdv = (b) => (b >> 4) * 10 + (b & 15);
t("DS1302: \u0111\u1ECDc \u0111\u01A1n t\u1EEBng thanh ghi \u2192 \u0111\xFAng gi\u1EDD hi\u1EC7n t\u1EA1i (BCD), ch\u1EA1y ti\u1EBFp theo th\u1EDDi gian", () => {
  const r = rtc(new Date(2025, 5, 7, 8, 9, 10));
  eq(bcdv(r.rd(0)), 10);
  eq(bcdv(r.rd(1)), 9);
  eq(bcdv(r.rd(2)), 8);
  eq(bcdv(r.rd(3)), 7);
  eq(bcdv(r.rd(4)), 6);
  eq(bcdv(r.rd(6)), 25);
  r.adv(75);
  eq(bcdv(r.rd(0)), 25, "gi\xE2y +75");
  eq(bcdv(r.rd(1)), 10, "ph\xFAt +1");
});
t("DS1302: \u0111\u1ECDc BURST 0xBF (virtuabotixRTC): 8 byte sec,min,hour,date,month,day,year,wp", () => {
  const r = rtc(new Date(2025, 11, 31, 23, 59, 58));
  const b = r.burst(8);
  eq(bcdv(b[0]), 58);
  eq(bcdv(b[1]), 59);
  eq(bcdv(b[2]), 23);
  eq(bcdv(b[3]), 31);
  eq(bcdv(b[4]), 12);
  eq(bcdv(b[6]), 25);
  r.adv(5);
  eq(bcdv(r.burst(8)[4]), 1, "sang th\xE1ng 1");
  eq(bcdv(r.burst(8)[6]), 26, "sang n\u0103m 26");
});
t("DS1302: sketch \u0111\u1EB7t gi\u1EDD (ghi c\xE1c thanh ghi) \u2192 ch\u1EA1y ti\u1EBFp t\u1EEB gi\u1EDD \u0111\xE3 \u0111\u1EB7t", () => {
  const r = rtc(new Date(2025, 0, 1, 0, 0, 0));
  r.wr(7, 0);
  r.wr(0, 48);
  r.wr(1, 21);
  r.wr(2, 19);
  r.wr(3, 32);
  r.wr(4, 3);
  r.wr(6, 36);
  eq(bcdv(r.rd(2)), 13);
  eq(bcdv(r.rd(6)), 24);
  r.adv(45);
  eq(bcdv(r.rd(0)), 15, "gi\xE2y");
  eq(bcdv(r.rd(1)), 16, "ph\xFAt");
});
t("DS1302: bit CH (0x80 \u1EDF thanh ghi gi\xE2y) d\u1EEBng \u0111\u1ED3ng h\u1ED3", () => {
  const r = rtc(new Date(2025, 0, 1, 10, 0, 0));
  r.wr(7, 0);
  r.wr(0, 128 | 32);
  const a = r.rd(0);
  r.adv(30);
  eq(r.rd(0), a, "\u0111\u1ED3ng h\u1ED3 \u0111\xE3 d\u1EEBng");
  ok((a & 128) !== 0, "CH v\u1EABn =1");
});
t("DS1302: WP=1 (ghi 0x80 v\xE0o thanh ghi 7) ch\u1EB7n ghi c\xE1c thanh ghi kh\xE1c", () => {
  const r = rtc(new Date(2025, 0, 1, 10, 0, 0));
  r.wr(7, 128);
  r.wr(1, 89);
  eq(bcdv(r.rd(1)), 0, "ph\xFAt kh\xF4ng \u0111\u1ED5i");
  r.wr(7, 0);
  r.wr(1, 89);
  eq(bcdv(r.rd(1)), 59);
});
t("DS1302: 31 byte RAM (0xC0/0xC1) \u0111\u1ECDc ghi \u0111\u01B0\u1EE3c", () => {
  const r = rtc(/* @__PURE__ */ new Date());
  r.wr(7, 0);
  r.wr(5, 165, true);
  eq(r.rd(5, true), 165);
  r.wr(0, 90, true);
  eq(r.rd(0, true), 90);
});
var Sched = class {
  now = 0;
  q = [];
  clock = (cb, c) => {
    this.q.push({ at: this.now + c, cb });
    this.q.sort((a, b) => a.at - b.at);
  };
  run(until) {
    while (this.q.length && this.q[0].at <= until) {
      const e = this.q.shift();
      this.now = e.at;
      e.cb();
    }
    this.now = until;
  }
};
var nmeaOk = (s) => {
  const m = /^\$(.*)\*([0-9A-F]{2})$/.exec(s);
  if (!m) return false;
  let x = 0;
  for (const ch of m[1]) x ^= ch.charCodeAt(0);
  return x === parseInt(m[2], 16);
};
t("GPS: UART 9600 8N1 (1667 chu k\u1EF3/bit) \u2192 c\xE2u NMEA gi\u1EA3i m\xE3 \u0111\xFAng v\xE0 CHECKSUM \u0111\xFAng", () => {
  const sc = new Sched();
  const log = [];
  new GpsUart(
    3,
    "$GNRMC,083559.00,A,1040.3374,N,10640.1431,E,0.5,147.1,181226,,,A*48\r\n$GNGGA,083559.00,1040.3374,N,10640.1431,E,1,08,1.0,32.5,M,,M,,*51\r\n",
    (l) => {
      if (!log.length || log[log.length - 1][1] !== l) log.push([sc.now, l]);
    },
    sc.clock
  );
  sc.run(1667 * 10 * 175);
  const levelAt = (t2) => {
    let l = 1;
    for (const [tt, v] of log) {
      if (tt <= t2) l = v;
      else break;
    }
    return l;
  };
  const bytes = [];
  let t0 = 0;
  for (let k = 0; k < 160; k++) {
    const start = log.find(([tt, v]) => tt >= t0 && v === 0);
    if (!start) break;
    let b = 0;
    for (let i = 0; i < 8; i++) b |= levelAt(start[0] + 1667 * (i + 1.5)) << i;
    ok(levelAt(start[0] + 1667 * 9.5) === 1, "stop bit");
    bytes.push(b);
    t0 = start[0] + 1667 * 9.5;
  }
  const text = String.fromCharCode(...bytes);
  const lines = text.split("\r\n").filter(Boolean);
  ok(lines.length >= 2, `ch\u1EC9 gi\u1EA3i m\xE3 \u0111\u01B0\u1EE3c ${lines.length} c\xE2u: ${JSON.stringify(text.slice(0, 60))}`);
  for (const l of lines.slice(0, 2)) ok(nmeaOk(l), `checksum sai: ${l}`);
  ok(lines[0].startsWith("$GNRMC"), "c\xE2u \u0111\u1EA7u RMC");
});
function ws(n) {
  const out = {};
  return { dev: new Ws2812(6, n, 0, (k, v) => {
    out[k] = v;
  }), out };
}
function sendFrame(w, grb2, hi0, hi1, period, t0 = 2e3) {
  let t2 = t0;
  for (const px of grb2) for (let i = 23; i >= 0; i--) {
    const bit = px >> i & 1;
    w.dev.onEdge(1, t2);
    w.dev.onEdge(0, t2 + (bit ? hi1 : hi0));
    t2 += period;
  }
  return t2;
}
var grb = (r, g, b) => g << 16 | r << 8 | b;
for (const [name, h0, h1, per] of [["th\u01B0 vi\u1EC7n chu\u1EA9n 16MHz (6/13 chu k\u1EF3)", 6, 13, 20], ["bit-bang _delay_us (11/17 chu k\u1EF3)", 11, 17, 30]]) {
  t(`WS2812 [${name}]: 4 LED m\xE0u kh\xE1c nhau \u2192 RGB \u0111\xFAng th\u1EE9 t\u1EF1 (GRB \u2192 RGB)`, () => {
    const w = ws(4);
    sendFrame(w, [grb(255, 0, 0), grb(0, 255, 0), grb(0, 0, 255), grb(18, 52, 86)], h0, h1, per);
    eq(JSON.stringify(w.out["ws:0"]), JSON.stringify([16711680, 65280, 255, 1193046]));
  });
}
t("WS2812: to\xE0n bit 0 (t\u1EAFt h\u1EBFt) v\xE0 to\xE0n bit 1 (tr\u1EAFng) \u0111\u1EC1u gi\u1EA3i m\xE3 \u0111\xFAng", () => {
  const a = ws(2);
  sendFrame(a, [0, 0], 6, 13, 20);
  eq(JSON.stringify(a.out["ws:0"]), JSON.stringify([0, 0]));
  const b = ws(2);
  sendFrame(b, [16777215, 16777215], 6, 13, 20);
  eq(JSON.stringify(b.out["ws:0"]), JSON.stringify([16777215, 16777215]));
});
t("WS2812: hai khung li\xEAn ti\u1EBFp (c\xE1ch nhau \u2265 50\xB5s latch) c\u1EADp nh\u1EADt m\xE0u m\u1EDBi", () => {
  const w = ws(1);
  let t2 = sendFrame(w, [grb(255, 0, 0)], 6, 13, 20);
  t2 += 1e3;
  sendFrame(w, [grb(0, 0, 255)], 6, 13, 20, t2);
  eq(JSON.stringify(w.out["ws:0"]), JSON.stringify([255]));
});
t("WS2812: khung ng\u1EAFn h\u01A1n s\u1ED1 LED khai b\xE1o \u0111\u01B0\u1EE3c ch\u1ED1t khi ngh\u1EC9 (latch) qua flush", () => {
  const w = ws(8);
  const end = sendFrame(w, [grb(1, 2, 3), grb(4, 5, 6)], 6, 13, 20);
  w.dev.flush(end + 1200);
  eq(JSON.stringify(w.out["ws:0"]), JSON.stringify([66051, 263430]));
});
t("microSD: kh\u1EDFi t\u1EA1o chu\u1EA9n CMD0\u2192R1=0x01, CMD8\u21920x01+echo 0x1AA, CMD55+ACMD41 \u2192 0x00, CMD58 OCR", () => {
  const sd = new Microsd(10);
  const cmd = (c, arg) => {
    sd.onByte(64 | c);
    sd.onByte(arg >>> 24);
    sd.onByte(arg >>> 16 & 255);
    sd.onByte(arg >>> 8 & 255);
    sd.onByte(arg & 255);
    sd.onByte(c === 0 ? 149 : 135);
    const r = [];
    for (let i = 0; i < 8; i++) r.push(sd.onByte(255));
    return r.filter((x) => x !== 255);
  };
  for (let i = 0; i < 10; i++) sd.onByte(255);
  eq(cmd(0, 0)[0], 1, "CMD0");
  const r8 = cmd(8, 426);
  eq(r8.join(), "1,0,0,1,170", "CMD8");
  eq(cmd(55, 0)[0], 1, "CMD55 khi c\xF2n idle");
  eq(cmd(41, 1073741824)[0], 0, "ACMD41 \u2192 s\u1EB5n s\xE0ng");
  eq(cmd(58, 0)[0], 0, "CMD58");
  eq(cmd(17, 0).slice(0, 2).join(), "0,254", "READ: R1 r\u1ED3i token 0xFE");
});
t("IR NEC: khung 9ms th\u1EA5p + 4.5ms cao + 32 bit (562\xB5s th\u1EA5p, 562/1687\xB5s cao) + stop; \u0111\u1EA7u ra t\xEDch c\u1EF1c m\u1EE9c th\u1EA5p, r\u1EA3nh = cao", () => {
  const sc = new Sched();
  const log = [];
  necSend(551489775, (l) => {
    const v = l ?? 1;
    if (!log.length || log[log.length - 1][1] !== v) log.push([sc.now, v]);
  }, sc.clock);
  sc.run(16 * 12e4);
  const us = (i) => (log[i + 1][0] - log[i][0]) / 16;
  ok(Math.abs(us(0) - 9e3) < 20 && log[0][1] === 0, "leader th\u1EA5p 9ms");
  ok(Math.abs(us(1) - 4500) < 20, "leader cao 4.5ms");
  let code = 0;
  for (let b = 0; b < 32; b++) {
    ok(Math.abs(us(2 + b * 2) - 562) < 10, `bit ${b} m\u1EE9c th\u1EA5p`);
    code |= (us(3 + b * 2) > 1e3 ? 1 : 0) << b >>> 0;
  }
  eq(code >>> 0, 551489775, "m\xE3 gi\u1EA3i m\xE3 \u0111\u01B0\u1EE3c");
  eq(log[log.length - 1][1], 1, "tr\u1EDF v\u1EC1 idle cao");
});
t('HC-05: nh\u1EADn "AT\r\n" qua RXD (9600 8N1) \u2192 tr\u1EA3 "OK\r\n" tr\xEAn TXD', () => {
  const sc = new Sched();
  const tx = [];
  let rxLvl = 1;
  const dev = new Hc05(1, 2, (l) => {
    if (!tx.length || tx[tx.length - 1][1] !== l) tx.push([sc.now, l]);
  }, () => rxLvl, sc.clock);
  const sendByte = (b, at) => {
    const bits = [0, ...Array.from({ length: 8 }, (_, i) => b >> i & 1), 1];
    bits.forEach((v, i) => sc.clock(() => {
      rxLvl = v;
      if (i === 0) dev.onEdge(1, 0);
    }, at + i * 1667 - sc.now));
  };
  const msg = [65, 84, 13, 10];
  msg.forEach((b, k) => sendByte(b, 1e3 + k * 16670));
  sc.run(1e3 + 16670 * 4 + 1667 * 60);
  const lv = (t2) => {
    let l = 1;
    for (const [tt, v] of tx) {
      if (tt <= t2) l = v;
      else break;
    }
    return l;
  };
  const out = [];
  let t0 = 0;
  for (let k = 0; k < 4; k++) {
    const st = tx.find(([tt, v]) => tt >= t0 && v === 0);
    if (!st) break;
    let b = 0;
    for (let i = 0; i < 8; i++) b |= lv(st[0] + 1667 * (i + 1.5)) << i;
    out.push(b);
    t0 = st[0] + 1667 * 9.5;
  }
  eq(JSON.stringify(out), JSON.stringify([79, 75, 13, 10]), "OK\\r\\n");
});
t("E-paper SSD1680: \u0111\u1EB7t c\u1EEDa s\u1ED5 X (0x44) + con tr\u1ECF (0x4E/0x4F), ghi RAM 0x24, nh\u1EA3 CS \u2192 ph\xE1t fb; 0x12 xo\xE1 tr\u1EAFng", () => {
  const out = {};
  const e = new Epd29(0, (k, v) => {
    out[k] = v;
  }, 5, 9);
  const cmd = (b) => e.onByte(b, 0), dat = (b) => e.onByte(b, 1);
  e.onCs(0);
  cmd(1);
  dat(39);
  dat(1);
  dat(0);
  cmd(17);
  dat(3);
  cmd(68);
  dat(0);
  dat(15);
  cmd(69);
  dat(0);
  dat(0);
  dat(39);
  dat(1);
  cmd(78);
  dat(0);
  cmd(79);
  dat(0);
  dat(0);
  cmd(36);
  for (let i = 0; i < 16 * 296; i++) dat(i % 2 ? 0 : 255);
  e.onCs(1);
  ok(out["epd:0"]?.length === 16 * 296 * 2, "fb hex \u0111\u1EE7 d\xE0i");
  ok(out["epd:0"].startsWith("ff00ff00"), "hai byte \u0111\u1EA7u \u0111\xFAng");
  const again = {};
  const e2 = new Epd29(0, (k, v) => {
    again[k] = v;
  }, 5, 9);
  e2.onCs(0);
  e2.onByte(18, 0);
  e2.onCs(1);
  ok(!("epd:0" in again), "reset kh\xF4ng ph\xE1t fb b\u1EA9n");
});
t("E-paper: byte r\u01A1i ngo\xE0i c\u1EEDa s\u1ED5 X kh\xF4ng ghi (gi\u1EDBi h\u1EA1n xe); xoay v\xF2ng h\xE0ng khi \u0111\u1EA7y X", () => {
  const fb = {};
  const e = new Epd29(0, (k, v) => {
    fb[k] = v;
  }, 5, 9);
  e.onCs(0);
  e.onByte(68, 0);
  e.onByte(0, 1);
  e.onByte(1, 1);
  e.onByte(78, 0);
  e.onByte(0, 1);
  e.onByte(79, 0);
  e.onByte(0, 1);
  e.onByte(0, 1);
  e.onByte(36, 0);
  for (const b of [170, 187, 204, 221]) e.onByte(b, 1);
  e.onCs(1);
  const h = fb["epd:0"];
  eq(h.slice(0, 4), "aabb", "h\xE0ng 0");
  eq(h.slice(32, 36), "ccdd", "h\xE0ng 1");
  ok(h.slice(4, 32).split("").every((c) => c === "f"), "c\xF2n l\u1EA1i tr\u1EAFng");
});
function ctx(type, levels, over = {}, props = {}) {
  const part = { id: "p", type, x: 0, y: 0, props };
  return {
    part,
    running: true,
    lvl: (id) => id in levels ? levels[id] : null,
    pwm: () => null,
    gpio: () => null,
    pinState: () => null,
    dev: () => void 0,
    down: () => false,
    wired: (id) => id in levels,
    ...over
  };
}
var attrs = (type, c) => WOKWI_MAP[type].attrs(c);
t("7 \u0111o\u1EA1n cathode chung: \u0111o\u1EA1n CAO + COM TH\u1EA4P m\u1EDBi s\xE1ng; COM \u0111\u1EC3 h\u1EDF ho\u1EB7c CAO th\xEC t\u1EAFt", () => {
  const on2 = attrs("seg7", ctx("seg7", { A: 1, B: 1, C: 0, D: 0, E: 0, F: 0, G: 0, COM: 0 })).values;
  eq(on2.join(), "1,1,0,0,0,0,0");
  eq(attrs("seg7", ctx("seg7", { A: 1, COM: null }, { wired: () => false })).values.join(), "0,0,0,0,0,0,0", "COM h\u1EDF");
  eq(attrs("seg7", ctx("seg7", { A: 1, COM: 1 })).values[0], 0, "COM cao");
});
t("7 \u0111o\u1EA1n anode chung: \u0111o\u1EA1n TH\u1EA4P + COM CAO m\u1EDBi s\xE1ng", () => {
  const v = attrs("seg7", ctx("seg7", { A: 0, B: 1, COM: 1 }, {}, { common: "anode" })).values;
  eq(v[0], 1);
  eq(v[1], 0);
});
t("7 \u0111o\u1EA1n \xD74 (cathode): ch\u1ECDn ch\u1EEF s\u1ED1 b\u1EB1ng m\u1EE9c TH\u1EA4P; ch\u1EEF s\u1ED1 m\u1EE9c cao th\xEC kh\xF4ng s\xE1ng", () => {
  const lv = { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 1, DP: 0, D1: 0, D2: 1, D3: 1, D4: 1 };
  const v = attrs("seg7-4", ctx("seg7-4", lv)).values;
  eq(v.slice(0, 8).join(), "1,1,1,1,1,1,1,0", "ch\u1EEF s\u1ED1 1 hi\u1EC7n s\u1ED1 8");
  eq(v.slice(8, 32).every((x) => x === 0), true, "ba ch\u1EEF s\u1ED1 c\xF2n l\u1EA1i t\u1EAFt");
});
t("LED RGB catot chung: k\xEAnh s\xE1ng ch\u1EC9 khi ch\xE2n C n\u1ED1i v\xE0 kh\xF4ng \u1EDF m\u1EE9c cao", () => {
  const a = attrs("rgb-led", ctx("rgb-led", { R: 1, G: 0, B: 1, C: 0 }));
  eq(a.ledRed, 1);
  eq(a.ledGreen, 0);
  eq(a.ledBlue, 1);
  const b = attrs("rgb-led", ctx("rgb-led", { R: 1, G: 1, B: 1, C: 1 }));
  eq(b.ledRed, 0, "C cao \u2192 kh\xF4ng c\xF3 d\xF2ng");
  const c = attrs("rgb-led", ctx("rgb-led", { R: 1 }, { wired: (id) => id === "R" }));
  eq(c.ledRed, 0, "C h\u1EDF \u2192 kh\xF4ng s\xE1ng");
});
t("LED thanh 10 \u0111o\u1EA1n: c\u1EA7n anode CAO v\xE0 catot TH\u1EA4P; \u01B0u ti\xEAn d\xF2ng th\u1EADt t\u1EEB b\u1ED9 gi\u1EA3i", () => {
  const v = attrs("led-bar", ctx("led-bar", { A1: 1, K1: 0, A2: 1, K2: 1, A3: 1 }, { wired: (id) => id !== "K3" })).values;
  eq(v[0], 1);
  eq(v[1], 0, "catot cao");
  eq(v[2], 0, "catot h\u1EDF");
  const elec = { ledState: /* @__PURE__ */ new Map([["p:1", "ok"], ["p:2", "off"]]), elemI: /* @__PURE__ */ new Map([["p:1", 5], ["p:2", 0]]) };
  const w = attrs("led-bar", ctx("led-bar", { A1: 1, K1: 0 }, { elec })).values;
  eq(w[0], 0.5, "\u0111\u1ED9 s\xE1ng \u221D d\xF2ng");
  eq(w[1], 0);
});
t("LED: \u0111\u1ED9 s\xE1ng li\xEAn t\u1EE5c theo d\xF2ng; ch\xE1y khi qu\xE1 d\xF2ng; t\u1EAFt khi ng\u01B0\u1EE3c c\u1EF1c", () => {
  const mk = (i, st) => attrs("led", ctx("led", {}, { elec: { ledState: /* @__PURE__ */ new Map([["p:A", st]]), elemI: /* @__PURE__ */ new Map([["p:A", i]]) } }, { color: "red" }));
  const a = mk(5, "ok");
  eq(a.value, true);
  eq(a.brightness, 0.5);
  eq(mk(0.4, "dim").brightness, 0.12, "s\xE0n 12%");
  eq(mk(30, "burn").brightness, 1);
  eq(mk(0, "off").value, false);
});
t("Servo: xung 1500\xB5s \u2192 gi\u1EEFa (0\xB0), 544\xB5s \u2192 \u221290\xB0, 2400\xB5s \u2192 +90\xB0 (th\u01B0 vi\u1EC7n Servo.write)", () => {
  const at = (us) => attrs("servo", ctx("servo", { SIG: 1 }, { pwm: () => ({ freq: 50, duty: us / 2e4 }) })).angle;
  ok(Math.abs(at(1472)) < 0.6, `gi\u1EEFa \u2248 0: ${at(1472)}`);
  ok(Math.abs(at(544) + 90) < 0.1, "544\xB5s");
  ok(Math.abs(at(2400) - 90) < 0.1, "2400\xB5s");
  eq(at(100), -90, "k\u1EB9p");
});
console.log(`
IoT device tests (2): ${pass} pass, ${fail} fail`);
if (fail) {
  console.log("\nFAILURES:\n  - " + failures.join("\n  - "));
  process.exit(1);
}
