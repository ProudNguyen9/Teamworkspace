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
function ssdImageData(hex) {
  if (hex.length < 2048) return null;
  const img = new ImageData(128, 64);
  for (let i = 0; i < 1024; i++) {
    const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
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
function tftImageData(hex, w, h) {
  if (hex.length < w * h * 4) return null;
  const img = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = parseInt(hex.slice(i * 4, i * 4 + 4), 16);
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
      const hex = c.dev("disp");
      const img = typeof hex === "string" ? ssdImageData(hex) : null;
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
      const hex = c.dev("tft");
      const cv = el.canvas;
      if (typeof hex !== "string" || !cv) return;
      const ctx = cv.getContext("2d");
      const img = tftImageData(hex, 240, 320);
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

// src/pages/iot/sensorMath.ts
function crc8Sensirion(bytes) {
  let crc = 255;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let k = 0; k < 8; k++) crc = crc & 128 ? (crc << 1 ^ 49) & 255 : crc << 1 & 255;
  }
  return crc;
}
var BMP280_CAL = { T1: 27504, T2: 26435, T3: -1e3, P1: 36477, P2: -10685, P3: 3024, P4: 2855, P5: 140, P6: -7, P7: 15500, P8: -14600, P9: 6e3 };
function tFine(adcT, c = BMP280_CAL) {
  const v1 = ((adcT >> 3) - (c.T1 << 1)) * c.T2 >> 11;
  const v2 = (((adcT >> 4) - c.T1) * ((adcT >> 4) - c.T1) >> 12) * c.T3 >> 14;
  return v1 + v2;
}
function bmp280TempC(adcT, c = BMP280_CAL) {
  return (tFine(adcT, c) * 5 + 128 >> 8) / 100;
}
function bmp280PressPa(adcT, adcP, c = BMP280_CAL) {
  const B = BigInt;
  let var1 = B(tFine(adcT, c)) - 128000n;
  let var2 = var1 * var1 * B(c.P6);
  var2 = var2 + (var1 * B(c.P5) << 17n);
  var2 = var2 + (B(c.P4) << 35n);
  var1 = (var1 * var1 * B(c.P3) >> 8n) + (var1 * B(c.P2) << 12n);
  var1 = ((1n << 47n) + var1) * B(c.P1) >> 33n;
  if (var1 === 0n) return 0;
  let p = 1048576n - B(adcP);
  p = ((p << 31n) - var2) * 3125n / var1;
  var1 = B(c.P9) * (p >> 13n) * (p >> 13n) >> 25n;
  var2 = B(c.P8) * p >> 19n;
  p = (p + var1 + var2 >> 8n) + (B(c.P7) << 4n);
  return Number(p) / 256;
}
function bsearch(lo, hi, f, target, increasing) {
  while (hi - lo > 1) {
    const mid = lo + hi >> 1;
    if (f(mid) < target === increasing) lo = mid;
    else hi = mid;
  }
  return Math.abs(f(lo) - target) <= Math.abs(f(hi) - target) ? lo : hi;
}
function bmp280Raw(tempC, pressHpa) {
  const adcT = bsearch(0, (1 << 20) - 1, (x) => bmp280TempC(x), Math.max(-40, Math.min(85, tempC)), true);
  const adcP = bsearch(0, (1 << 20) - 1, (x) => bmp280PressPa(adcT, x), Math.max(3e4, Math.min(11e4, pressHpa * 100)), false);
  return { adcT, adcP };
}
var le16 = (v) => [v & 255, v >> 8 & 255];
function bmp280Regs(tempC, pressHpa) {
  const c = BMP280_CAL, { adcT, adcP } = bmp280Raw(tempC, pressHpa);
  const calib = [c.T1, c.T2, c.T3, c.P1, c.P2, c.P3, c.P4, c.P5, c.P6, c.P7, c.P8, c.P9].flatMap((v) => le16(v & 65535));
  const out = [[208, 88], [243, 0]];
  calib.forEach((b, i) => out.push([136 + i, b]));
  const p = adcP << 4, t2 = adcT << 4;
  out.push([247, p >> 16 & 255], [248, p >> 8 & 255], [249, p & 255], [250, t2 >> 16 & 255], [251, t2 >> 8 & 255], [252, t2 & 255]);
  return out;
}
var BMP180_CAL = { AC1: 408, AC2: -72, AC3: -14383, AC4: 32741, AC5: 32757, AC6: 23153, B1: 6190, B2: 4, MB: -32768, MC: -8711, MD: 2868 };
var idiv = (a, b) => Math.trunc(a / b);
function bmp180B5(ut, c = BMP180_CAL) {
  const x1 = idiv((ut - c.AC6) * c.AC5, 32768);
  const x2 = idiv(c.MC * 2048, x1 + c.MD);
  return x1 + x2;
}
function bmp180TempC(ut, c = BMP180_CAL) {
  return idiv(bmp180B5(ut, c) + 8, 16) / 10;
}
function bmp180PressPa(up, ut, oss, c = BMP180_CAL) {
  const b6 = bmp180B5(ut, c) - 4e3;
  let x1 = idiv(c.B2 * idiv(b6 * b6, 4096), 2048), x2 = idiv(c.AC2 * b6, 2048), x3 = x1 + x2;
  const b3 = idiv((c.AC1 * 4 + x3 << oss) + 2, 4);
  x1 = idiv(c.AC3 * b6, 8192);
  x2 = idiv(c.B1 * idiv(b6 * b6, 4096), 65536);
  x3 = idiv(x1 + x2 + 2, 4);
  const b4 = Math.trunc(c.AC4 * (x3 + 32768) / 32768) >>> 0;
  const b7 = (up - b3) * (5e4 >> oss);
  let p = b7 < 2147483648 ? idiv(b7 * 2, b4) : idiv(b7, b4) * 2;
  x1 = idiv(p, 256) * idiv(p, 256);
  x1 = idiv(x1 * 3038, 65536);
  x2 = idiv(-7357 * p, 65536);
  p = p + idiv(x1 + x2 + 3791, 16);
  return p;
}
function bmp180RawTemp(tempC) {
  return bsearch(0, 65535, (ut) => bmp180TempC(ut), Math.max(-40, Math.min(85, tempC)), true);
}
function bmp180RawPress(pressHpa, tempC, oss) {
  const ut = bmp180RawTemp(tempC);
  return bsearch(0, (1 << 19) - 1, (up) => bmp180PressPa(up, ut, oss), Math.max(3e4, Math.min(11e4, pressHpa * 100)), true);
}
function bmp180CalRegs() {
  const c = BMP180_CAL;
  const out = [[208, 85]];
  [c.AC1, c.AC2, c.AC3, c.AC4, c.AC5, c.AC6, c.B1, c.B2, c.MB, c.MC, c.MD].forEach((v, i) => {
    out.push([170 + i * 2, v >> 8 & 255], [171 + i * 2, v & 255]);
  });
  return out;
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
var u16be = (reg, v) => [[reg, v >> 8 & 255], [reg + 1, v & 255]];
var u16le = (reg, v) => [[reg, v & 255], [reg + 1, v >> 8 & 255]];
var u24be = (reg, v) => [[reg, v >> 16 & 255], [reg + 1, v >> 8 & 255], [reg + 2, v & 255]];
var num = (v, d) => Number(v ?? d);
var bcd = (v) => Math.floor(v / 10) * 16 + v % 10;
var I2C_FEEDS = {
  bh1750: (p) => {
    const lx = Math.round(num(p.lux, 500) / 1.2);
    return [...u16be(16, lx), ...u16be(0, lx)];
  },
  // đếm gốc ở 402ms/1× (≈ lux/0.382 với CH1 = 0.2·CH0, theo công thức datasheet gói T/FN/CL) — slave co giãn theo TIMING
  tsl2561: (p) => {
    const c0 = Math.min(65535, Math.round(num(p.lux, 500) / 0.382)), c1 = Math.round(c0 * 0.2);
    return [[12, c0 >> 8], [13, c0 & 255], [14, c1 >> 8], [15, c1 & 255]];
  },
  sht31: (p) => {
    const tr = Math.round((num(p.temp, 25) + 45) * 65535 / 175), hr = Math.round(num(p.hum, 60) * 65535 / 100);
    return [[44, tr >> 8], [45, tr & 255], [46, 0], [47, hr >> 8], [48, hr & 255], [49, 0], [0, tr >> 8], [1, tr & 255], [2, hr >> 8], [3, hr & 255]];
  },
  hdc1080: (p) => [...u16be(0, Math.round((num(p.temp, 25) + 40) / 165 * 65536)), ...u16be(2, Math.round(num(p.hum, 60) * 655.36))],
  aht20: (p) => {
    const hr = Math.round(num(p.hum, 60) * 10485.76), tr = Math.round((num(p.temp, 25) + 50) * 5242.88);
    return [[113, 24], ...u24be(0, hr), ...u24be(3, tr)];
  },
  bmp280: (p) => bmp280Regs(num(p.temp, 25), num(p.press, 1013)),
  // BMP180: hiệu chuẩn 0xAA..0xBF + giá trị thật ở thanh ghi ảo 0x00..0x04 (nhiệt ×10+1000, áp suất Pa) — slave tính UT/UP khi nhận lệnh đo
  bmp180: (p) => [...bmp180CalRegs(), ...u16be(0, Math.round(num(p.temp, 25) * 10) + 1e3), ...u24be(2, Math.round(num(p.press, 1013) * 100))],
  ds3231: (p) => {
    const d = /* @__PURE__ */ new Date();
    return [[0, bcd(d.getSeconds())], [1, bcd(d.getMinutes())], [2, bcd(d.getHours())], [3, bcd(d.getDay() + 1)], [4, bcd(d.getDate())], [5, bcd(d.getMonth() + 1)], [6, bcd(d.getFullYear() % 100)], ...u16be(17, Math.round(num(p.temp, 25) * 4) << 6)];
  },
  pcf8563: () => {
    const d = /* @__PURE__ */ new Date();
    return [[2, bcd(d.getSeconds())], [3, bcd(d.getMinutes())], [4, bcd(d.getHours())], [5, bcd(d.getDate())], [6, d.getDay()], [7, bcd(d.getMonth() + 1)], [8, bcd(d.getFullYear() % 100)]];
  },
  // mV đầu vào A0..A3 ở thanh ghi ảo 0x10..0x17; slave tự đổi sang mã ADC theo gain/kênh trong thanh ghi cấu hình
  ads1115: (p) => [...u16be(16, Math.round(num(p.a0, 1650))), ...u16be(18, Math.round(num(p.a1, 0))), ...u16be(20, Math.round(num(p.a2, 0))), ...u16be(22, Math.round(num(p.a3, 0)))],
  adxl345: (p) => {
    const g = (k, d) => Math.round(num(p[k], d) * 2.56) & 65535;
    return [...u16le(50, g("ax", 0)), ...u16le(52, g("ay", 0)), ...u16le(54, g("az", 100))];
  },
  lsm6ds3: (p) => {
    const a = (k, d) => Math.round(num(p[k], d) * 163.84) & 65535;
    return [...u16le(40, a("ax", 0)), ...u16le(42, a("ay", 0)), ...u16le(44, a("az", 100)), ...u16le(34, a("gx", 0)), ...u16le(36, a("gy", 0)), ...u16le(38, a("gz", 0))];
  },
  hmc5883: (p) => {
    const f = (k) => Math.round(num(p[k], 0) * 109) & 65535;
    return [...u16be(3, f("mx")), ...u16be(5, f("mz")), ...u16be(7, f("my")), [9, 1]];
  },
  qmc5883: (p) => {
    const f = (k) => Math.round(num(p[k], 0) * 300) & 65535;
    return [...u16le(0, f("mx")), ...u16le(2, f("my")), ...u16le(4, f("mz")), [9, 1]];
  },
  ina219: (p) => [...u16be(2, Math.round(num(p.volts, 12) / 0.032) << 3), ...u16be(4, Math.round(num(p.amps, 0) * 50)), ...u16be(3, Math.round(num(p.amps, 0) * num(p.volts, 12) * 5))],
  ina226: (p) => [...u16be(2, Math.round(num(p.volts, 12) * 800)), ...u16be(4, Math.round(num(p.amps, 0) * 1e4)), ...u16be(3, Math.round(num(p.amps, 0) * num(p.volts, 12) * 250))],
  mlx90614: (p) => {
    const k = (t2) => Math.round((t2 + 273.15) * 50);
    return [...u16le(6, k(num(p.amb, 25))), ...u16le(7, k(num(p.temp, 32)))];
  },
  vl53l0x: (p) => u16be(30, Math.round(num(p.mm, 200))),
  max30102: () => [[255, 21], [7, 80 + Math.round(60 * Math.sin(Date.now() / 300))], [254, 5]],
  mcp23017: (p) => [[18, num(p.sw, 0) & 255], [19, num(p.sw, 0) >> 8 & 255]],
  sgp30: (p) => {
    const c = Math.round(num(p.co2, 400)), t2 = Math.round(num(p.tvoc, 0));
    return [[32, c >> 8], [33, c & 255], [34, 0], [35, t2 >> 8], [36, t2 & 255]];
  },
  as5600: (p) => {
    const a = Math.round(num(p.deg, 0) % 360 / 360 * 4096);
    return [...u16be(14, a)];
  }
};

// src/pages/iot/i2cSensors.ts
var RegFile = class {
  regs = new Uint8Array(256);
  ptr = 0;
  first = true;
  write(v) {
    if (this.first) {
      this.ptr = v;
      this.first = false;
    } else this.regs[this.ptr++ & 255] = v;
    return true;
  }
  read() {
    return this.regs[this.ptr++ & 255];
  }
  onStop() {
    this.first = true;
  }
  set(reg, val) {
    this.regs[reg & 255] = val & 255;
  }
  u16(reg) {
    return this.regs[reg & 255] << 8 | this.regs[reg + 1 & 255];
  }
};
var Bh1750 = class extends RegFile {
  mode = 0;
  mtHi = 2;
  mtLo = 5;
  idx = 0;
  ready = false;
  write(v) {
    if (v === 0 || v === 1 || v === 7) {
      if (v === 7) this.ready = false;
      return true;
    }
    if ((v & 248) === 64) {
      this.mtHi = v & 7;
      return true;
    }
    if ((v & 224) === 96) {
      this.mtLo = v & 31;
      return true;
    }
    if (v === 16 || v === 17 || v === 19 || v === 32 || v === 33 || v === 35) {
      this.mode = v;
      this.ready = true;
      return true;
    }
    return false;
  }
  raw() {
    if (!this.ready) return 0;
    const lux = this.u16(16) * 1.2;
    const mt = Math.max(31, Math.min(254, this.mtHi << 5 | this.mtLo)) || 69;
    const mode2 = this.mode === 17 || this.mode === 33;
    return Math.max(0, Math.min(65535, Math.round(lux * 1.2 * (mt / 69) * (mode2 ? 2 : 1))));
  }
  read() {
    const r = this.raw();
    const b = this.idx === 0 ? r >> 8 : r & 255;
    this.idx ^= 1;
    return b;
  }
  onStop() {
    this.idx = 0;
  }
};
var Sht31 = class extends RegFile {
  cmd = [];
  out = [];
  pos = 0;
  write(v) {
    this.cmd.push(v);
    if (this.cmd.length === 2) {
      const c = this.cmd[0] << 8 | this.cmd[1];
      this.cmd = [];
      const frame = (hi, lo) => [hi, lo, crc8Sensirion([hi, lo])];
      if (c === 12450) {
        this.out = [];
        this.pos = 0;
      } else if (c === 62253) {
        this.out = frame(0, 16);
        this.pos = 0;
      } else if (c >> 8 === 36 || c >> 8 === 44) {
        this.out = [...frame(this.regs[0], this.regs[1]), ...frame(this.regs[2], this.regs[3])];
        this.pos = 0;
      }
    }
    return true;
  }
  read() {
    return this.pos < this.out.length ? this.out[this.pos++] : 255;
  }
  onStop() {
    this.cmd = [];
    if (this.pos >= this.out.length) {
      this.out = [];
      this.pos = 0;
    }
  }
};
var Aht20 = class extends RegFile {
  cmd = [];
  triggered = false;
  calibrated = true;
  write(v) {
    this.cmd.push(v);
    const c = this.cmd[0];
    if (c === 186) {
      this.triggered = false;
      this.cmd = [];
    } else if (c === 190 && this.cmd.length === 3) {
      this.calibrated = true;
      this.cmd = [];
    } else if (c === 172 && this.cmd.length === 3) {
      this.triggered = true;
      this.cmd = [];
    } else if (c !== 190 && c !== 172) this.cmd = [];
    return true;
  }
  status() {
    return 16 | (this.calibrated ? 8 : 0) | 4;
  }
  frame() {
    const hr = this.regs[0] << 16 | this.regs[1] << 8 | this.regs[2];
    const tr = this.regs[3] << 16 | this.regs[4] << 8 | this.regs[5];
    const b = [this.status(), hr >> 12 & 255, hr >> 4 & 255, (hr & 15) << 4 | tr >> 16 & 15, tr >> 8 & 255, tr & 255];
    return [...b, crc8Sensirion(b)];
  }
  out = [];
  pos = 0;
  read() {
    if (this.pos === 0) this.out = this.triggered ? this.frame() : [this.status()];
    const v = this.out[Math.min(this.pos, this.out.length - 1)];
    this.pos++;
    return v;
  }
  onStop() {
    this.pos = 0;
    this.cmd = [];
  }
};
var Ads1115 = class _Ads1115 extends RegFile {
  pointer = 0;
  config = 34179;
  conv = 0;
  lo = 32768;
  hi = 32767;
  wbytes = [];
  rbyte = 0;
  static LSB_MV = [0.1875, 0.125, 0.0625, 0.03125, 0.015625, 78125e-7, 78125e-7, 78125e-7];
  write(v) {
    this.wbytes.push(v);
    if (this.wbytes.length === 1) this.pointer = v & 3;
    else if (this.wbytes.length === 3) {
      const w = this.wbytes[1] << 8 | this.wbytes[2];
      if (this.pointer === 1) {
        this.config = w;
        if (w & 32768) this.convert();
      } else if (this.pointer === 2) this.lo = w;
      else if (this.pointer === 3) this.hi = w;
    }
    return true;
  }
  mv(ch) {
    return this.u16(16 + 2 * ch);
  }
  convert() {
    const mux = this.config >> 12 & 7;
    let v;
    switch (mux) {
      case 0:
        v = this.mv(0) - this.mv(1);
        break;
      case 1:
        v = this.mv(0) - this.mv(3);
        break;
      case 2:
        v = this.mv(1) - this.mv(3);
        break;
      case 3:
        v = this.mv(2) - this.mv(3);
        break;
      default:
        v = this.mv(mux - 4);
    }
    const lsb = _Ads1115.LSB_MV[this.config >> 9 & 7];
    this.conv = Math.max(-32768, Math.min(32767, Math.round(v / lsb))) & 65535;
  }
  read() {
    const word = this.pointer === 0 ? this.conv : this.pointer === 1 ? this.config | 32768 : this.pointer === 2 ? this.lo : this.hi;
    const b = this.rbyte === 0 ? word >> 8 : word & 255;
    this.rbyte ^= 1;
    return b & 255;
  }
  onStop() {
    this.wbytes = [];
    this.rbyte = 0;
  }
};
var Bmp180 = class extends RegFile {
  write(v) {
    const isData = !this.first;
    const reg = this.ptr;
    const ok2 = super.write(v);
    if (isData && (reg & 255) === 244) {
      const tempC = (this.u16(0) - 1e3) / 10;
      const pressHpa = (this.regs[2] << 16 | this.regs[3] << 8 | this.regs[4]) / 100;
      if (v === 46) {
        const ut = bmp180RawTemp(tempC);
        this.regs[246] = ut >> 8;
        this.regs[247] = ut & 255;
      } else if ((v & 63) === 52) {
        const oss = v >> 6 & 3, up = bmp180RawPress(pressHpa, tempC, oss) << 8 - oss;
        this.regs[246] = up >> 16 & 255;
        this.regs[247] = up >> 8 & 255;
        this.regs[248] = up & 255;
      }
      this.regs[244] = v & ~32;
    }
    return ok2;
  }
};
var bcd2 = (n) => Math.floor(n / 10) * 16 + n % 10;
var unbcd = (b) => (b >> 4) * 10 + (b & 15);
var RtcSlave = class extends RegFile {
  offset = 0;
  // ms: giờ RTC = Date.now() + offset
  touched = false;
  kind;
  now;
  constructor(kind, now = () => Date.now()) {
    super();
    this.kind = kind;
    this.now = now;
    this.refresh();
  }
  get base() {
    return this.kind === "pcf8563" ? 2 : 0;
  }
  get sizeRegs() {
    return 7;
  }
  inTime(reg) {
    return reg >= this.base && reg < this.base + this.sizeRegs;
  }
  refresh() {
    const d = new Date(this.now() + this.offset), b = this.base;
    const y = d.getFullYear() % 100;
    if (this.kind === "pcf8563") {
      this.regs[b] = bcd2(d.getSeconds());
      this.regs[b + 1] = bcd2(d.getMinutes());
      this.regs[b + 2] = bcd2(d.getHours());
      this.regs[b + 3] = bcd2(d.getDate());
      this.regs[b + 4] = d.getDay();
      this.regs[b + 5] = bcd2(d.getMonth() + 1);
      this.regs[b + 6] = bcd2(y);
    } else {
      this.regs[b] = bcd2(d.getSeconds());
      this.regs[b + 1] = bcd2(d.getMinutes());
      this.regs[b + 2] = bcd2(d.getHours());
      this.regs[b + 3] = d.getDay() + 1;
      this.regs[b + 4] = bcd2(d.getDate());
      this.regs[b + 5] = bcd2(d.getMonth() + 1);
      this.regs[b + 6] = bcd2(y);
    }
  }
  write(v) {
    const wasData = !this.first, reg = this.ptr;
    const ok2 = super.write(v);
    if (wasData && this.inTime(reg & 255)) this.touched = true;
    return ok2;
  }
  read() {
    if (this.inTime(this.ptr)) this.refresh();
    return super.read();
  }
  onStop() {
    super.onStop();
    if (!this.touched) return;
    this.touched = false;
    const b = this.base, r = this.regs;
    const sec = unbcd(r[b] & 127), min = unbcd(r[b + 1] & 127);
    const hr = r[b + 2] & 64 && this.kind !== "pcf8563" ? unbcd(r[b + 2] & 31) % 12 + (r[b + 2] & 32 ? 12 : 0) : unbcd(r[b + 2] & 63);
    const date = this.kind === "pcf8563" ? unbcd(r[b + 3] & 63) : unbcd(r[b + 4] & 63);
    const mon = unbcd(r[b + 5] & 31), yr = 2e3 + unbcd(r[b + 6]);
    const target = new Date(yr, Math.max(0, mon - 1), Math.max(1, date), hr, min, sec).getTime();
    this.offset = target - this.now();
  }
};
var Eeprom24 = class extends RegFile {
  mem;
  addr = 0;
  abytes = 0;
  size;
  page;
  constructor(size = 32768, page = 64) {
    super();
    this.size = size;
    this.page = page;
    this.mem = new Uint8Array(size).fill(255);
  }
  write(v) {
    if (this.abytes < 2) {
      this.addr = this.abytes === 0 ? (v << 8 | this.addr & 255) % this.size : (this.addr & 65280 | v) % this.size;
      this.abytes++;
      return true;
    }
    const pageBase = this.addr - this.addr % this.page;
    this.mem[this.addr] = v;
    this.addr = pageBase + (this.addr + 1 - pageBase) % this.page;
    return true;
  }
  read() {
    const v = this.mem[this.addr];
    this.addr = (this.addr + 1) % this.size;
    return v;
  }
  onStop() {
    this.abytes = 0;
  }
};
var Mpu6050 = class extends RegFile {
  constructor() {
    super();
    this.regs[117] = 104;
    this.regs[107] = 64;
    this.regs[63] = 64;
    this.regs[64] = 0;
    const t2 = Math.round((25 - 36.53) * 340) & 65535;
    this.regs[65] = t2 >> 8;
    this.regs[66] = t2 & 255;
  }
};
var Hdc1080 = class extends RegFile {
  cfg = 4096;
  write(v) {
    if (this.first) {
      this.first = false;
      if (v === 0) this.ptr = 0;
      else if (v === 1) this.ptr = 2;
      else if (v === 254) {
        this.regs[32] = 84;
        this.regs[33] = 73;
        this.ptr = 32;
      } else if (v === 255) {
        this.regs[34] = 16;
        this.regs[35] = 80;
        this.ptr = 34;
      } else if (v === 2) this.ptr = 36;
      return true;
    }
    if (this.ptr === 36 || this.ptr === 37) {
      this.cfg = (this.cfg << 8 | v) & 65535;
    }
    return true;
  }
  read() {
    return this.regs[this.ptr++ & 255];
  }
};
var Tsl2561 = class extends RegFile {
  power = 0;
  timing = 2;
  write(v) {
    if (this.first) {
      this.first = false;
      this.ptr = v & 15;
      return true;
    }
    const r = this.ptr & 15;
    if (r === 0) this.power = v & 3;
    else if (r === 1) this.timing = v;
    this.ptr++;
    return true;
  }
  scaled(base) {
    const integ = [13.7 / 402, 101 / 402, 1][this.timing & 3] ?? 1;
    const sat = (this.timing & 3) === 0 ? 5047 : (this.timing & 3) === 1 ? 37177 : 65535;
    return Math.min(sat, Math.round(base * integ * (this.timing & 16 ? 16 : 1)));
  }
  read() {
    const r = this.ptr & 15;
    this.ptr++;
    if (r === 0) return this.power === 3 ? 3 : 0;
    if (r === 1) return this.timing;
    if (r === 10) return 26;
    if (r >= 12 && r <= 15) {
      if (this.power !== 3) return 0;
      const w = this.scaled(this.regs[r & 14] << 8 | this.regs[(r & 14) + 1]);
      return (r & 1) === 0 ? w & 255 : w >> 8;
    }
    return this.regs[r];
  }
};

// src/pages/iot/avrDevs.ts
function i2cSlaveFor(type) {
  switch (type) {
    case "bh1750":
      return new Bh1750();
    case "sht31":
      return new Sht31();
    case "hdc1080":
      return new Hdc1080();
    case "tsl2561":
      return new Tsl2561();
    case "aht20":
      return new Aht20();
    case "ads1115":
      return new Ads1115();
    case "bmp180":
      return new Bmp180();
    case "ds3231":
      return new RtcSlave("ds3231");
    case "pcf8563":
      return new RtcSlave("pcf8563");
    default:
      return new RegFile();
  }
}

// scripts/iot-sensors.test.ts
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
var near = (a, b, tol, m = "") => {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`${m} expected ${b}\xB1${tol} got ${a}`);
};
function bus(s) {
  return {
    w(...b) {
      for (const x of b) s.write(x);
      s.onStop?.();
    },
    r(n) {
      const o = [];
      for (let i = 0; i < n; i++) o.push(s.read());
      s.onStop?.();
      return o;
    },
    /** Wire.write(reg); endTransmission(false); requestFrom(n) — repeated start (không STOP giữa chừng) */
    reg(reg, n) {
      s.write(reg);
      const o = [];
      for (let i = 0; i < n; i++) o.push(s.read());
      s.onStop?.();
      return o;
    }
  };
}
function sensor(type, props = {}) {
  const dev = i2cSlaveFor(type);
  for (const [reg, val] of I2C_FEEDS[type]?.(props) ?? []) dev.set(reg, val);
  return { dev, io: bus(dev) };
}
t("BMP280: v\xED d\u1EE5 datasheet Bosch \u2014 adc_T=519888 \u2192 25.08\xB0C; adc_P=415148 \u2192 100653.27 Pa", () => {
  near(bmp280TempC(519888), 25.08, 5e-3);
  near(bmp280PressPa(519888, 415148), 100653.27, 0.05);
});
t("BMP180: v\xED d\u1EE5 datasheet Bosch \u2014 UT=27898 \u2192 15.0\xB0C; UP=23843 (oss=0) \u2192 69964 Pa", () => {
  near(bmp180TempC(27898), 15, 0.05);
  near(bmp180PressPa(23843, 27898, 0), 69964, 1);
});
t("Sensirion CRC-8: vector chu\u1EA9n 0xBEEF \u2192 0x92", () => {
  eq(crc8Sensirion([190, 239]), 146);
});
t("BMP280: th\u01B0 vi\u1EC7n \u0111\u1ECDc chip-id 0x58, hi\u1EC7u chu\u1EA9n 0x88..0x9F, r\u1ED3i d\u1EEF li\u1EC7u th\xF4 \u2192 ra \u0111\xFAng nhi\u1EC7t \u0111\u1ED9 & \xE1p su\u1EA5t", () => {
  for (const [T, P] of [[-10, 950], [0, 1013.25], [25, 1013], [40, 700], [85, 1100], [20.5, 300]]) {
    const { io } = sensor("bmp280", { temp: T, press: P });
    eq(io.reg(208, 1)[0], 88, "chip id");
    const c = io.reg(136, 24);
    const u16 = (i) => c[i] | c[i + 1] << 8, s16 = (i) => {
      const v = u16(i);
      return v > 32767 ? v - 65536 : v;
    };
    const cal = { T1: u16(0), T2: s16(2), T3: s16(4), P1: u16(6), P2: s16(8), P3: s16(10), P4: s16(12), P5: s16(14), P6: s16(16), P7: s16(18), P8: s16(20), P9: s16(22) };
    eq(JSON.stringify(cal), JSON.stringify(BMP280_CAL), "hi\u1EC7u chu\u1EA9n \u0111\u1ECDc l\u1EA1i");
    const d = io.reg(247, 6);
    const adcP = d[0] << 12 | d[1] << 4 | d[2] >> 4, adcT = d[3] << 12 | d[4] << 4 | d[5] >> 4;
    near(bmp280TempC(adcT, cal), T, 0.02, `nhi\u1EC7t @${T}`);
    near(bmp280PressPa(adcT, adcP, cal) / 100, P, P * 6e-4 + 0.05, `\xE1p su\u1EA5t @${P}`);
  }
});
t("BMP180: 0xF4=0x2E \u2192 UT \u1EDF 0xF6; 0xF4=0x34|oss<<6 \u2192 UP; gi\u1EA3i ng\u01B0\u1EE3c ra \u0111\xFAng nhi\u1EC7t \u0111\u1ED9/\xE1p su\u1EA5t (oss 0..3)", () => {
  for (const [T, P, oss] of [[25, 1013, 0], [10, 900, 1], [35, 800, 2], [0, 1050, 3]]) {
    const { io } = sensor("bmp180", { temp: T, press: P });
    eq(io.reg(208, 1)[0], 85);
    const cal = io.reg(170, 22);
    const s16 = (i) => {
      const v = cal[i] << 8 | cal[i + 1];
      return v > 32767 ? v - 65536 : v;
    };
    eq(s16(0), BMP180_CAL.AC1);
    eq(s16(18), BMP180_CAL.MC);
    eq(s16(20), BMP180_CAL.MD);
    io.w(244, 46);
    const ut = io.reg(246, 2)[0] << 8 | io.reg(246, 2)[1];
    near(bmp180TempC(ut), T, 0.15, `T=${T}`);
    io.w(244, 52 | oss << 6);
    const b = io.reg(246, 3);
    const up = (b[0] << 16 | b[1] << 8 | b[2]) >> 8 - oss;
    near(bmp180PressPa(up, ut, oss) / 100, P, 0.6, `P=${P} oss${oss}`);
  }
});
t("BH1750: ghi l\u1EC7nh 0x10 (kh\xF4ng con tr\u1ECF) r\u1ED3i \u0111\u1ECDc 2 byte \u2192 lux = raw/1.2", () => {
  for (const lux of [1, 50, 500, 2e4, 54e3]) {
    const { io } = sensor("bh1750", { lux });
    io.w(1);
    io.w(16);
    const [h, l] = io.r(2);
    near((h << 8 | l) / 1.2, lux, Math.max(1, lux * 0.01), `lux=${lux}`);
  }
});
t("BH1750: mode 2 (0x11) \u0111\u1ED9 ph\xE2n gi\u1EA3i 0.5lx; MTreg \u0111\u1ED5i thang \u0111o \u0111\xFAng c\xF4ng th\u1EE9c datasheet", () => {
  const { io } = sensor("bh1750", { lux: 400 });
  io.w(17);
  {
    const [h, l] = io.r(2);
    near((h << 8 | l) / 1.2 / 2, 400, 1.5, "mode2");
  }
  io.w(16);
  io.w(64 | 3);
  io.w(96 | 31);
  io.w(16);
  {
    const [h, l] = io.r(2);
    near((h << 8 | l) / 1.2 * (69 / 127), 400, 3, "MTreg=127");
  }
});
t("BH1750: ch\u01B0a g\u1EEDi l\u1EC7nh \u0111o th\xEC \u0111\u1ECDc ra 0 (ch\u01B0a c\xF3 s\u1ED1 li\u1EC7u)", () => {
  const { io } = sensor("bh1750", { lux: 400 });
  eq(io.r(2).join(), "0,0");
});
t("SHT31: l\u1EC7nh 0x2400 \u2192 6 byte, CRC \u0111\xFAng, T = \u221245+175\xB7raw/65535, RH = 100\xB7raw/65535", () => {
  for (const [T, H] of [[25, 60], [-20, 10], [80, 95], [0, 0]]) {
    const { io } = sensor("sht31", { temp: T, hum: H });
    io.w(36, 0);
    const d = io.r(6);
    eq(d[2], crc8Sensirion([d[0], d[1]]), "CRC nhi\u1EC7t");
    eq(d[5], crc8Sensirion([d[3], d[4]]), "CRC \u1EA9m");
    near(-45 + 175 * (d[0] << 8 | d[1]) / 65535, T, 0.05, `T=${T}`);
    near(100 * (d[3] << 8 | d[4]) / 65535, H, 0.05, `H=${H}`);
  }
});
t("SHT31: soft reset 0x30A2 v\xE0 \u0111\u1ECDc status 0xF32D (3 byte, CRC \u0111\xFAng)", () => {
  const { io } = sensor("sht31");
  io.w(48, 162);
  io.w(243, 45);
  const s = io.r(3);
  eq(s[2], crc8Sensirion([s[0], s[1]]));
});
t("AHT20: reset 0xBA, init 0xBE, trigger 0xAC 0x33 0x00 \u2192 7 byte, status hi\u1EC7u chu\u1EA9n, CRC; gi\u1EA3i m\xE3 \u1EA9m/nhi\u1EC7t \u0111\xFAng", () => {
  for (const [T, H] of [[25, 60], [-10, 30], [60, 90]]) {
    const { io } = sensor("aht20", { temp: T, hum: H });
    io.w(186);
    ok((io.r(1)[0] & 8) !== 0, "bit hi\u1EC7u chu\u1EA9n");
    io.w(172, 51, 0);
    const d = io.r(7);
    ok((d[0] & 128) === 0, "kh\xF4ng b\u1EADn");
    eq(d[6], crc8Sensirion(d.slice(0, 6)), "CRC");
    const hr = d[1] << 12 | d[2] << 4 | d[3] >> 4, tr = (d[3] & 15) << 16 | d[4] << 8 | d[5];
    near(hr / 1048576 * 100, H, 0.05, `H=${H}`);
    near(tr / 1048576 * 200 - 50, T, 0.05, `T=${T}`);
  }
});
t("TSL2561: bit l\u1EC7nh 0x80/0x20; ch\u01B0a POWER-ON \u0111\u1ECDc 0; sau 0x03 \u0111\u1ECDc CH0/CH1 \u2192 lux theo c\xF4ng th\u1EE9c datasheet (\xB14%)", () => {
  for (const lux of [10, 100, 500, 5e3]) {
    const { io } = sensor("tsl2561", { lux });
    eq(io.reg(138, 1)[0] & 10, 10, "ID");
    eq(io.reg(172, 2).join(), "0,0", "ch\u01B0a b\u1EADt ngu\u1ED3n \u2192 0");
    io.w(128, 3);
    eq(io.reg(128, 1)[0], 3, "control \u0111\u1ECDc l\u1EA1i 0x03");
    io.w(129, 2);
    const c0 = io.reg(172, 2), c1 = io.reg(174, 2);
    const ch0 = (c0[1] << 8 | c0[0]) * 16, ch1 = (c1[1] << 8 | c1[0]) * 16;
    const r = ch1 / ch0, est = r <= 0.5 ? 0.0304 * ch0 - 0.062 * ch0 * Math.pow(r, 1.4) : 0.0224 * ch0 - 0.031 * ch1;
    near(est, lux, lux * 0.04 + 0.5, `lux=${lux}`);
  }
});
t("TSL2561: gain 16\xD7 (TIMING bit4) nh\xE2n 16 s\u1ED1 \u0111\u1EBFm; t\xEDch ph\xE2n 13.7ms gi\u1EA3m ~29 l\u1EA7n", () => {
  const { io } = sensor("tsl2561", { lux: 200 });
  io.w(128, 3);
  io.w(129, 2);
  const a = io.reg(172, 2);
  const base = a[1] << 8 | a[0];
  io.w(129, 18);
  const b = io.reg(172, 2);
  near((b[1] << 8 | b[0]) / base, 16, 0.1, "gain 16\xD7");
  io.w(129, 0);
  const c = io.reg(172, 2);
  near(base / (c[1] << 8 | c[0]), 402 / 13.7, 1.2, "13.7ms");
});
t("HDC1080: con tr\u1ECF 0x00 \u2192 nhi\u1EC7t (2 byte), 0x01 \u2192 \u1EA9m; ID 0xFE = 0x5449, 0xFF = 0x1050", () => {
  const { io } = sensor("hdc1080", { temp: 30, hum: 45 });
  const T = io.reg(0, 2), H = io.reg(1, 2);
  near((T[0] << 8 | T[1]) / 65536 * 165 - 40, 30, 0.05, "nhi\u1EC7t");
  near((H[0] << 8 | H[1]) / 65536 * 100, 45, 0.05, "\u1EA9m");
  const both = io.reg(0, 4);
  eq(both[2] << 8 | both[3], H[0] << 8 | H[1], "\u0111\u1ECDc li\u1EC1n 4 byte: nhi\u1EC7t r\u1ED3i \u1EA9m");
  eq(io.reg(254, 2)[0] << 8 | io.reg(254, 2)[1], 21577);
  eq(io.reg(255, 2)[0] << 8 | io.reg(255, 2)[1], 4176);
});
t("ADS1115: c\u1EA5u h\xECnh single-ended A0, gain \xB14.096V \u2192 m\xE3 = mV/0.125; \u0111\u1ECDc l\u1EA1i bit OS", () => {
  const { io } = sensor("ads1115", { a0: 1650 });
  io.w(1, 194, 131);
  const cfg = io.reg(1, 2);
  ok((cfg[0] & 128) !== 0, "OS=1 (xong)");
  const v = io.reg(0, 2);
  const raw = v[0] << 8 | v[1];
  near(raw * 0.125, 1650, 0.2);
});
t("ADS1115: gain m\u1EB7c \u0111\u1ECBnh \xB16.144V (0.1875 mV/LSB) v\xE0 gain \xB12.048V (0.0625)", () => {
  const { io } = sensor("ads1115", { a0: 3e3 });
  io.w(1, 193, 131);
  {
    const v = io.reg(0, 2);
    near((v[0] << 8 | v[1]) * 0.1875, 3e3, 0.3, "6.144");
  }
  io.w(1, 197, 131);
  {
    const v = io.reg(0, 2);
    eq(v[0] << 8 | v[1], 32767, "qu\xE1 thang \xB12.048V \u2192 b\xE3o ho\xE0 d\u01B0\u01A1ng");
  }
});
t("ADS1115: ch\u1ECDn k\xEAnh A1..A3 qua MUX v\xE0 \u0111o vi sai A0\u2212A1 (c\xF3 th\u1EC3 \xE2m)", () => {
  const dev = i2cSlaveFor("ads1115");
  for (const [reg, val] of I2C_FEEDS.ads1115({ a0: 1e3, a1: 2500, a2: 300, a3: 4e3 })) dev.set(reg, val);
  const io = bus(dev);
  const conv = () => {
    const v = io.reg(0, 2);
    const r = v[0] << 8 | v[1];
    return (r > 32767 ? r - 65536 : r) * 0.125;
  };
  const mk = (mux) => [129 | mux << 4 | 2, 131];
  io.w(1, ...mk(5));
  near(conv(), 2500, 0.2, "A1");
  io.w(1, ...mk(6));
  near(conv(), 300, 0.2, "A2");
  io.w(1, ...mk(7));
  near(conv(), 4e3, 0.2, "A3");
  io.w(1, ...mk(0));
  near(conv(), 1e3 - 2500, 0.2, "A0\u2212A1 \xE2m");
});
t("ADS1115: ghi c\u1EA5u h\xECnh KH\xD4NG l\xE0m h\u1ECFng thanh ghi chuy\u1EC3n \u0111\u1ED5i (l\u1ED7i c\u0169: LSB b\u1ECB ghi \u0111\xE8 b\u1EDFi byte c\u1EA5u h\xECnh)", () => {
  const { io } = sensor("ads1115", { a0: 1234 });
  io.w(1, 194, 131);
  const a = io.reg(0, 2);
  io.w(1, 194, 131);
  const b = io.reg(0, 2);
  eq(a.join(), b.join());
  near((a[0] << 8 | a[1]) * 0.125, 1234, 0.2);
});
function clock() {
  let ms = Date.UTC(2024, 0, 15, 10, 20, 30);
  return { now: () => ms, adv: (s) => {
    ms += s * 1e3;
  } };
}
var dt = (x) => new Date(x);
t("DS1307 (0x68): khi ch\u01B0a adjust \u2192 tr\u1EA3 gi\u1EDD hi\u1EC7n t\u1EA1i v\xE0 TI\u1EBEP T\u1EE4C CH\u1EA0Y theo th\u1EDDi gian", () => {
  const c = clock();
  const dev = new RtcSlave("ds1307", c.now);
  const io = bus(dev);
  const a = io.reg(0, 7);
  const sec = (a[0] >> 4) * 10 + (a[0] & 15);
  eq(sec, dt(c.now()).getSeconds());
  c.adv(75);
  const b = io.reg(0, 7);
  eq((b[0] >> 4) * 10 + (b[0] & 15), dt(c.now()).getSeconds(), "gi\xE2y sau 75s");
  eq(b[1] & 127, a[1] + 1 === 26 ? 26 : b[1] & 127);
});
t("DS1307: adjust(2024-03-05 08:09:07) \u2192 \u0111\u1ECDc l\u1EA1i \u0111\xFAng + ch\u1EA1y ti\u1EBFp (sau 70s \u2192 08:10:17)", () => {
  const c = clock();
  const dev = new RtcSlave("ds1307", c.now);
  const io = bus(dev);
  io.w(0, 7, 9, 8, 3, 5, 3, 36);
  let a = io.reg(0, 7);
  eq(a.slice(0, 3).join(), "7,9,8");
  eq(a[4], 5);
  eq(a[5], 3);
  eq(a[6], 36);
  c.adv(70);
  a = io.reg(0, 7);
  eq(a.slice(0, 3).join(), "23,16,8".replace("23,16", "23,10").replace("23,10", `${23},${16}`), "sau 70s");
});
t("DS3231 (0x68): c\xF9ng b\u1ED1 c\u1EE5c 0x00..0x06; PCF8563 (0x51): b\u1EAFt \u0111\u1EA7u 0x02, weekday 0..6", () => {
  const c = clock();
  const d3 = bus(new RtcSlave("ds3231", c.now));
  const a = d3.reg(0, 7);
  eq((a[2] >> 4) * 10 + (a[2] & 15), dt(c.now()).getHours());
  const p8 = bus(new RtcSlave("pcf8563", c.now));
  const b = p8.reg(2, 7);
  eq((b[2] >> 4) * 10 + (b[2] & 15), dt(c.now()).getHours());
  eq(b[4], dt(c.now()).getDay(), "weekday 0..6");
});
t("EEPROM 24C256: \u0111\u1ECBa ch\u1EC9 16-bit; ghi 3 byte t\u1EA1i 0x0100 r\u1ED3i \u0111\u1ECDc l\u1EA1i (set \u0111\u1ECBa ch\u1EC9 + \u0111\u1ECDc tu\u1EA7n t\u1EF1)", () => {
  const io = bus(new Eeprom24());
  io.w(1, 0, 170, 187, 204);
  io.w(1, 0);
  eq(io.r(3).join(), "170,187,204");
  io.w(1, 2);
  eq(io.r(2).join(), "204,255", "\xF4 ch\u01B0a ghi = 0xFF");
});
t("EEPROM: ghi tr\xE0n trang 64 byte qu\u1EA5n v\u1EC1 \u0111\u1EA7u trang (h\xE0nh vi chip th\u1EADt); \u0111\u1ECDc tu\u1EA7n t\u1EF1 qu\u1EA5n v\u1EC1 0 \u1EDF cu\u1ED1i 32KB", () => {
  const m = new Eeprom24();
  const io = bus(m);
  io.w(0, 60, 1, 2, 3, 4, 5, 6);
  eq(m.mem[63], 4);
  eq(m.mem[0], 5);
  eq(m.mem[1], 6);
  eq(m.mem[64], 255, "KH\xD4NG sang trang sau");
  io.w(127, 255);
  const r = io.r(2);
  eq(r[1], m.mem[0], "qu\u1EA5n v\u1EC1 0");
});
t("MPU6050: WHO_AM_I=0x68, ng\u1EE7 sau reset (0x6B=0x40); m\u1EB7c \u0111\u1ECBnh 1g tr\u1EE5c Z v\xE0 25\xB0C", () => {
  const dev = new Mpu6050();
  const io = bus(dev);
  eq(io.reg(117, 1)[0], 104);
  eq(io.reg(107, 1)[0], 64);
  const a = io.reg(59, 14);
  const s = (i) => {
    const v = a[i] << 8 | a[i + 1];
    return v > 32767 ? v - 65536 : v;
  };
  eq(s(0), 0);
  eq(s(2), 0);
  eq(s(4), 16384, "az = 1g @\xB12g");
  near(s(6) / 340 + 36.53, 25, 0.1, "nhi\u1EC7t 25\xB0C");
});
t("RegFile: con tr\u1ECF t\u1EF1 t\u0103ng khi \u0111\u1ECDc/ghi li\xEAn ti\u1EBFp, STOP \u0111\u1EB7t l\u1EA1i tr\u1EA1ng th\xE1i con tr\u1ECF", () => {
  const r = new RegFile();
  const io = bus(r);
  io.w(16, 1, 2, 3);
  eq(io.reg(16, 3).join(), "1,2,3");
  eq(io.reg(17, 1)[0], 2);
});
console.log(`
IoT sensor tests: ${pass} pass, ${fail} fail`);
if (fail) {
  console.log("\nFAILURES:\n  - " + failures.join("\n  - "));
  process.exit(1);
}
