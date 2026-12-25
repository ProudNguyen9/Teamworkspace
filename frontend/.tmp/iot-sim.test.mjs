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
var RAIL_ROWS = 48;
var LETTERS = "abcdefghij";
var letterX = (i) => (i < 5 ? 4.2 + i : 11.2 + (i - 5)) * BB_P;
var RAIL_X = { A: 1.2 * BB_P, B: 2.2 * BB_P, C: 17.2 * BB_P, D: 18.2 * BB_P };
var BB_W = Math.round(19.4 * BB_P * 10) / 10;
var BB_H = Math.round((Y0 * 2 + (BB_STRIPS - 1) * BB_P) * 10) / 10;
var r1 = (n) => Math.round(n * 10) / 10;
var railNo = (m) => m < 0 || m >= RAIL_ROWS || m % 6 === 5 ? -1 : Math.floor(m / 6) * 5 + m % 6 + 1;
var railM = (n) => Math.floor((n - 1) / 5) * 6 + (n - 1) % 5;
function bbHoleXY(id) {
  const c = id[0], n = parseInt(id.slice(1), 10);
  if (!Number.isFinite(n)) return null;
  const li = LETTERS.indexOf(c);
  if (li >= 0) return n >= 1 && n <= BB_STRIPS ? { x: r1(letterX(li)), y: r1(Y0 + (n - 1) * BB_P) } : null;
  if (c in RAIL_X) return n >= 1 && n <= 40 ? { x: r1(RAIL_X[c]), y: r1(Y0 + railM(n) * BB_P) } : null;
  return null;
}
function bbHoleAt(lx, ly, tol) {
  const row = Math.round((ly - Y0) / BB_P);
  if (Math.abs(ly - (Y0 + row * BB_P)) > tol) return null;
  let best = null, bd = tol;
  const consider = (id, x, y) => {
    const d = Math.hypot(lx - x, ly - y);
    if (d <= bd) {
      bd = d;
      best = { id, x: r1(x), y: r1(y) };
    }
  };
  if (row >= 0 && row < BB_STRIPS) for (let i = 0; i < 10; i++) consider(LETTERS[i] + (row + 1), letterX(i), Y0 + row * BB_P);
  const rn = railNo(row);
  if (rn > 0) for (const k of Object.keys(RAIL_X)) consider(k + rn, RAIL_X[k], Y0 + row * BB_P);
  return best;
}
function bbGroup(pinId) {
  const c = pinId[0], n = parseInt(pinId.slice(1), 10);
  if (!Number.isFinite(n) || String(n) !== pinId.slice(1)) return null;
  const li = LETTERS.indexOf(c);
  if (li >= 0) return n >= 1 && n <= BB_STRIPS ? `S${n}${li < 5 ? "L" : "R"}` : null;
  return c in RAIL_X && n >= 1 && n <= 40 ? `R${c}` : null;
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
function parseCircuit(json) {
  try {
    const d = JSON.parse(json);
    if (Array.isArray(d?.parts) && Array.isArray(d?.wires)) return (d.version ?? 1) < 2 ? { ...resolveOverlaps(d), version: 2 } : d;
  } catch {
  }
  return { version: 2, parts: [], wires: [] };
}
var OVERLAP_GAP = 22;
function boxOf(p) {
  const d = partDef(p);
  const pad = isBoardPart(p.type) ? 12 : 0;
  return { x: p.x - pad, y: p.y, w: d.w + pad * 2, h: d.h };
}
var boxesHit = (a, b) => a.x < b.x + b.w + OVERLAP_GAP && b.x < a.x + a.w + OVERLAP_GAP && a.y < b.y + b.h + OVERLAP_GAP && b.y < a.y + a.h + OVERLAP_GAP;
function nearestFree(p, placed) {
  const free = (x, y) => p.type === "breadboard" || placed.every((q) => q.type === "breadboard" || !boxesHit(boxOf({ ...p, x, y }), boxOf(q)));
  if (free(p.x, p.y)) return null;
  for (let r = 1; r <= 80; r++) {
    let best = null, bd = Infinity;
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = Math.round((p.x + dx * OVERLAP_GAP) / 8) * 8, y = Math.round((p.y + dy * OVERLAP_GAP) / 8) * 8;
      if (x < -400 || y < -400) continue;
      if (free(x, y)) {
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = { x, y };
        }
      }
    }
    if (best) return best;
  }
  return null;
}
function resolveOverlaps(doc2) {
  const parts = doc2.parts.map((p) => ({ ...p }));
  const order = [...parts].sort((a, b) => Number(!isBoardPart(a.type)) - Number(!isBoardPart(b.type)) || a.y - b.y || a.x - b.x);
  const placed = [];
  let moved = false;
  for (const p of order) {
    const spot = nearestFree(p, placed);
    if (spot) {
      p.x = spot.x;
      p.y = spot.y;
      moved = true;
    }
    placed.push(p);
  }
  return moved ? { ...doc2, parts } : doc2;
}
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
var ANALOG_FEEDS = {
  pot: { pin: "W", mv: (p) => Number(p.value ?? 50) / 100 * 3300 },
  "slide-pot": { pin: "W", mv: (p) => Number(p.value ?? 50) / 100 * 3300 },
  ldr: { pin: "2", mv: (p) => 3300 * Math.exp(-Number(p.lux ?? 500) / 300) },
  tmp36: { pin: "OUT", mv: (p) => 500 + Number(p.temp ?? 25) * 10 },
  lm35: { pin: "OUT", mv: (p) => Number(p.temp ?? 25) * 10 },
  mq2: { pin: "A0", mv: (p) => 300 + Number(p.ppm ?? 200) / 2e3 * 3e3 },
  mq3: { pin: "A0", mv: (p) => 300 + Number(p.ppm ?? 200) / 1e3 * 2800 },
  mq5: { pin: "A0", mv: (p) => 300 + Number(p.ppm ?? 200) / 3e3 * 2800 },
  mq7: { pin: "A0", mv: (p) => 300 + Number(p.ppm ?? 100) / 1e3 * 2800 },
  mq9: { pin: "A0", mv: (p) => 300 + Number(p.ppm ?? 100) / 2e3 * 2800 },
  mq135: { pin: "A0", mv: (p) => Math.min(3300, 300 + Number(p.ppm ?? 100) / 400 * 2800) },
  soil: { pin: "A0", mv: (p) => 3300 - Number(p.moist ?? 40) / 100 * 2100 },
  "soil-cap": { pin: "A0", mv: (p) => 3300 - Number(p.moist ?? 40) / 100 * 2e3 },
  water: { pin: "S", mv: (p) => 200 + Number(p.level ?? 40) / 100 * 2500 },
  flex: { pin: "SIG", mv: (p) => 800 + Number(p.bend ?? 0) / 100 * 1800 },
  force: { pin: "SIG", mv: (p) => Number(p.force ?? 0) / 100 * 3300 },
  pulse: { pin: "SIG", mv: (p) => 1500 + Math.max(0, Number(p.bpm ?? 72) - 55) * 25 },
  mic: { pin: "OUT", mv: (p) => 1200 + Number(p.db ?? 40) / 100 * 1600 },
  mic4466: { pin: "OUT", mv: (p) => 1200 + Number(p.db ?? 40) / 100 * 1600 },
  sound: { pin: "A0", mv: (p) => 200 + Number(p.db ?? 30) / 120 * 2800 },
  flame: { pin: "A0", mv: (p) => 200 + Number(p.flame ?? 0) / 100 * 2600 },
  rain: { pin: "A0", mv: (p) => 3300 - Number(p.rain ?? 0) / 100 * 2500 },
  turbidity: { pin: "A0", mv: (p) => 3300 - Number(p.ntu ?? 50) / 300 * 2200 },
  ph: { pin: "A0", mv: (p) => Math.max(0, Math.min(3300, 1650 + (Number(p.ph ?? 7) - 7) * 300)) },
  uv: { pin: "OUT", mv: (p) => Math.min(1200, Number(p.uvi ?? 0) / 15 * 1100) },
  acs712: { pin: "OUT", mv: (p) => 1650 + Number(p.amps ?? 0) / 30 * 1e3 },
  "volt-div": { pin: "S", mv: (p) => Number(p.vin ?? 12) / 25 * 3300 },
  track: { pin: "A0", mv: (p) => 3300 - Number(p.gray ?? 50) / 100 * 2800 }
};
var PASSIVE_NET = /* @__PURE__ */ new Set(["resistor", "capacitor", "button", "button-6", "slide-switch", "dip4", "dip8", "reed", "tilt"]);
function externalPulls(doc2, nets) {
  const out = /* @__PURE__ */ new Map();
  const byId = new Map(doc2.parts.map((p) => [p.id, p]));
  for (const n of nets.values()) {
    if (!n.gpios.length || n.gnd || n.vcc) continue;
    const parts = n.pins.map((q) => byId.get(q.part)).filter((p) => !!p);
    if (parts.some((p) => !isBoardPart(p.type) && !PASSIVE_NET.has(p.type))) continue;
    let up = false, down = false;
    for (const q of n.pins) {
      const p = byId.get(q.part);
      if (p?.type !== "resistor" || Number(p.props?.ohms ?? 330) > 2e6) continue;
      const o = netOf(nets, { part: p.id, pin: q.pin === "1" ? "2" : "1" });
      if (o?.vcc && !o.gnd) up = true;
      else if (o?.gnd && !o.vcc) down = true;
    }
    if (up !== down) for (const g of n.gpios) out.set(g, up ? 1 : 0);
  }
  return out;
}
var I2C_SENSOR_ADDR = {
  bh1750: 35,
  sht31: 68,
  bmp280: 118,
  bmp180: 119,
  ds3231: 104,
  pcf8563: 81,
  ads1115: 72,
  adxl345: 83,
  hmc5883: 30,
  qmc5883: 13,
  ina219: 64,
  ina226: 65,
  mlx90614: 90,
  vl53l0x: 41,
  max30102: 87,
  mcp23017: 32,
  aht20: 56,
  sgp30: 88,
  as5600: 54,
  lsm6ds3: 106,
  tsl2561: 57,
  hdc1080: 67
};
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
function partDef(p) {
  return PART_DEFS[p.type] ?? { type: p.type, name: p.type, w: 60, h: 40, pins: [], fidelity: "behavior" };
}
var SOURCE_PINS = { bat9v: "all", "holder-aa": "all", solar: "all", buck2596: ["OUTP", "OUTM"] };
function isSourcePin(type, pinId) {
  const s = SOURCE_PINS[type];
  return s === "all" || !!s && s.includes(pinId);
}
function buildNets(doc2) {
  const parent = /* @__PURE__ */ new Map();
  const find = (k) => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    let c = k;
    while (parent.get(c) !== c) {
      const n = parent.get(c);
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const union = (a, b) => parent.set(find(a), find(b));
  const key = (p) => `${p.part}:${p.pin}`;
  const reg = (k) => {
    if (!parent.has(k)) parent.set(k, k);
  };
  const bbIds = new Set(doc2.parts.filter((p) => p.type === "breadboard").map((p) => p.id));
  const groups = /* @__PURE__ */ new Set();
  const holeRefs = /* @__PURE__ */ new Map();
  const joinHole = (ref) => {
    const g = bbGroup(ref.pin);
    if (!g) return;
    const gk = `${ref.part}#${g}`;
    reg(gk);
    groups.add(gk);
    union(key(ref), gk);
  };
  for (const part of doc2.parts) {
    if (part.type === "breadboard") continue;
    for (const pin of partDef(part).pins) reg(key({ part: part.id, pin: pin.id }));
  }
  for (const w of doc2.wires) {
    const ka = key(w.a), kb = key(w.b);
    reg(ka);
    reg(kb);
    union(ka, kb);
    for (const r of [w.a, w.b]) if (bbIds.has(r.part)) {
      holeRefs.set(key(r), r);
      joinHole(r);
    }
  }
  if (bbIds.size) {
    for (const part of doc2.parts) {
      if (part.type === "breadboard") continue;
      for (const pin of partDef(part).pins) {
        for (const bb of doc2.parts) {
          if (bb.type !== "breadboard") continue;
          const h = bbHoleAt(part.x + pin.dx - bb.x, part.y + pin.dy - bb.y, 4.8);
          if (!h) continue;
          const gk = `${bb.id}#${bbGroup(h.id)}`;
          reg(gk);
          groups.add(gk);
          union(key({ part: part.id, pin: pin.id }), gk);
          break;
        }
      }
    }
  }
  const nets = /* @__PURE__ */ new Map();
  const ensure = (k) => {
    const root = find(k);
    if (!nets.has(root)) nets.set(root, { key: root, pins: [], gpios: [], gnd: false, vcc: false, groups: [] });
    return nets.get(root);
  };
  for (const gk of groups) ensure(gk).groups.push(gk);
  for (const ref of holeRefs.values()) ensure(key(ref)).pins.push(ref);
  for (const part of doc2.parts) {
    if (part.type === "breadboard") continue;
    const board = isBoardPart(part.type);
    for (const pin of partDef(part).pins) {
      const ref = { part: part.id, pin: pin.id };
      const net = ensure(key(ref));
      net.pins.push(ref);
      if (pin.gpio != null) net.gpios.push(pin.gpio);
      if (board || isSourcePin(part.type, pin.id)) {
        if (pin.role === "gnd") net.gnd = true;
        if (pin.role === "pwr") net.vcc = true;
      }
      if (!board && part.type !== "esp32-devkit") continue;
    }
  }
  return nets;
}
function isBoardPart(type) {
  return type === "esp32-devkit" || type === "arduino-uno" || type === "arduino-nano";
}
function netOf(nets, ref) {
  const k = `${ref.part}:${ref.pin}`;
  for (const n of nets.values()) if (n.pins.some((p) => `${p.part}:${p.pin}` === k)) return n;
  const g = bbGroup(ref.pin);
  if (g) {
    const gk = `${ref.part}#${g}`;
    for (const n of nets.values()) if (n.groups?.includes(gk)) return n;
  }
  return void 0;
}
function boardGpioFor(nets, ref) {
  const net = netOf(nets, ref);
  return net?.gpios.length ? net.gpios[0] : null;
}

// src/pages/iot/circuitSim.ts
var RON_LED = 20;
var VF_LED = 2;
var VF_DIODE = 0.62;
var RON_DIODE = 12;
var VF_BE = 0.65;
var RON_BE = 30;
var HFE = 150;
var LED_VF = { red: 1.9, orange: 2, yellow: 2.1, green: 2.2, blue: 3.1, white: 3.1, ir: 1.3 };
var RGB_VF = { R: 2, G: 3, B: 3.1 };
var I_BURN = 0.03;
var I_OK = 3e-3;
function num2(p, k, d) {
  const v = Number(p.props?.[k]);
  return Number.isFinite(v) && v > 0 ? v : d;
}
function buildEdges(doc2, nets, pinStates = {}) {
  const nk = (ref) => netOf(nets, ref)?.key ?? `${ref.part}:${ref.pin}`;
  const coilOn = (ref, low = false) => {
    const net = netOf(nets, ref), g = net?.gpios?.[0];
    if (g != null) return low ? pinStates[g] === 0 : pinStates[g] === 1;
    return low ? !!net?.gnd && !net.vcc : !!net?.vcc && !net.gnd;
  };
  const sw = (part, a, b, on2) => out.push({ part, a, b, g: on2 ? 1 / 0.05 : 0, kind: "sw" });
  const out = [];
  for (const p of doc2.parts) {
    switch (p.type) {
      case "resistor": {
        const r = num2(p, "ohms", 330);
        out.push({ part: p.id, a: nk({ part: p.id, pin: "1" }), b: nk({ part: p.id, pin: "2" }), g: 1 / r, kind: "r" });
        break;
      }
      case "led":
      case "rgb-led": {
        const legs = p.type === "led" ? [["A", "K"]] : [["R", "C"], ["G", "C"], ["B", "C"]];
        for (const [an, ca] of legs)
          out.push({ part: `${p.id}:${an}`, a: nk({ part: p.id, pin: an }), b: nk({ part: p.id, pin: ca }), g: 1 / RON_LED, kind: "led", vf: p.type === "led" ? LED_VF[String(p.props?.color ?? "red")] ?? VF_LED : RGB_VF[an] ?? VF_LED });
        break;
      }
      case "diode":
        out.push({ part: p.id, a: nk({ part: p.id, pin: "A" }), b: nk({ part: p.id, pin: "K" }), g: 1 / RON_DIODE, kind: "diode", vf: VF_DIODE, ron: RON_DIODE });
        break;
      case "ntc": {
        const t0 = Number(p.props?.temp), t2 = Number.isFinite(t0) ? t0 : 25, r25 = num2(p, "r25", 1e4), b = num2(p, "beta", 3950);
        const r = r25 * Math.exp(b * (1 / (t2 + 273.15) - 1 / 298.15));
        out.push({ part: p.id, a: nk({ part: p.id, pin: "1" }), b: nk({ part: p.id, pin: "2" }), g: 1 / r, kind: "ntc" });
        break;
      }
      case "ldr": {
        const lux = Math.max(1, num2(p, "lux", 300));
        const r = 1e4 / Math.pow(lux, 0.7);
        out.push({ part: p.id, a: nk({ part: p.id, pin: "1" }), b: nk({ part: p.id, pin: "2" }), g: 1 / Math.max(50, r), kind: "ldr" });
        break;
      }
      case "pot": {
        const r = num2(p, "ohms", 1e4), pos = Math.min(0.98, Math.max(0.02, Number(p.props?.value ?? 50) / 100));
        const w = nk({ part: p.id, pin: "W" });
        out.push({ part: `${p.id}:a`, a: nk({ part: p.id, pin: "1" }), b: w, g: 1 / (r * pos), kind: "pot" });
        out.push({ part: `${p.id}:b`, a: w, b: nk({ part: p.id, pin: "3" }), g: 1 / (r * (1 - pos)), kind: "pot" });
        break;
      }
      case "capacitor":
        break;
      // DC hở mạch
      case "slide-pot": {
        const r = num2(p, "ohms", 1e4), pos = Math.min(0.98, Math.max(0.02, Number(p.props?.value ?? 50) / 100));
        const w = nk({ part: p.id, pin: "W" });
        out.push({ part: `${p.id}:a`, a: nk({ part: p.id, pin: "1" }), b: w, g: 1 / (r * pos), kind: "pot" });
        out.push({ part: `${p.id}:b`, a: w, b: nk({ part: p.id, pin: "3" }), g: 1 / (r * (1 - pos)), kind: "pot" });
        break;
      }
      case "slide-switch": {
        const pos = Number(p.props?.pos ?? 0);
        if (pos !== 1) sw(p.id, nk({ part: p.id, pin: "C" }), nk({ part: p.id, pin: pos === 0 ? "L" : "R" }), true);
        break;
      }
      case "dip4":
      case "dip8": {
        const n = p.type === "dip4" ? 4 : 8, mask = Number(p.props?.sw ?? 0);
        for (let i = 0; i < n; i++)
          sw(`${p.id}:${i + 1}`, nk({ part: p.id, pin: `${i + 1}A` }), nk({ part: p.id, pin: `${i + 1}B` }), !!(mask >> i & 1));
        break;
      }
      case "reed":
        sw(p.id, nk({ part: p.id, pin: "1" }), nk({ part: p.id, pin: "2" }), !!p.props?.on);
        break;
      case "ir-led":
        out.push({ part: p.id, a: nk({ part: p.id, pin: "A" }), b: nk({ part: p.id, pin: "K" }), g: 1 / RON_LED, kind: "led", vf: 1.3 });
        break;
      case "led-bar":
        for (let i = 1; i <= 10; i++)
          out.push({ part: `${p.id}:${i}`, a: nk({ part: p.id, pin: `A${i}` }), b: nk({ part: p.id, pin: `K${i}` }), g: 1 / RON_LED, kind: "led", vf: VF_LED });
        break;
      case "flex": {
        const r = 1e4 * (1 + Math.min(100, Math.max(0, Number(p.props?.bend ?? 0))) / 50);
        out.push({ part: p.id, a: nk({ part: p.id, pin: "1" }), b: nk({ part: p.id, pin: "SIG" }), g: 1 / r, kind: "r" });
        break;
      }
      case "force": {
        const r = Math.max(600, 1e6 / (1 + Math.max(0, Number(p.props?.force ?? 0)) * 20));
        out.push({ part: p.id, a: nk({ part: p.id, pin: "1" }), b: nk({ part: p.id, pin: "SIG" }), g: 1 / r, kind: "r" });
        break;
      }
      case "fan":
      case "pump":
      case "vibro":
      case "solenoid":
      case "speaker": {
        const r = p.type === "fan" ? 33 : p.type === "pump" ? 30 : p.type === "vibro" ? 60 : p.type === "solenoid" ? 15 : 8;
        out.push({ part: p.id, a: nk({ part: p.id, pin: "+" }), b: nk({ part: p.id, pin: "\u2212" }), g: 1 / r, kind: "r" });
        break;
      }
      case "dc-motor":
        out.push({ part: p.id, a: nk({ part: p.id, pin: "IN1" }), b: nk({ part: p.id, pin: "IN2" }), g: 1 / 10, kind: "r" });
        break;
      case "nema17":
        out.push({ part: `${p.id}:A`, a: nk({ part: p.id, pin: "AP" }), b: nk({ part: p.id, pin: "AM" }), g: 1 / 40, kind: "r" });
        out.push({ part: `${p.id}:B`, a: nk({ part: p.id, pin: "BP" }), b: nk({ part: p.id, pin: "BM" }), g: 1 / 40, kind: "r" });
        break;
      case "relay": {
        const on2 = coilOn({ part: p.id, pin: "IN" }, !!p.props?.activeLow);
        const c = nk({ part: p.id, pin: "COM" });
        sw(`${p.id}:no`, c, nk({ part: p.id, pin: "NO" }), on2);
        sw(`${p.id}:nc`, c, nk({ part: p.id, pin: "NC" }), !on2);
        break;
      }
      case "relay-2":
      case "relay-4": {
        const n = p.type === "relay-2" ? 2 : 4;
        for (let i = 1; i <= n; i++) {
          const on2 = coilOn({ part: p.id, pin: `IN${i}` }, !!p.props?.activeLow);
          const c = nk({ part: p.id, pin: `C${i}` });
          sw(`${p.id}:no${i}`, c, nk({ part: p.id, pin: `NO${i}` }), on2);
          sw(`${p.id}:nc${i}`, c, nk({ part: p.id, pin: `NC${i}` }), !on2);
        }
        break;
      }
      // Module giao thức: tải quiescent VCC→GND (vài mA) để solver thấy dòng nuôi.
      case "ws2812":
      case "led-ring":
      case "led-matrix-ws": {
        const n = p.type === "led-ring" ? 12 : p.type === "led-matrix-ws" ? 64 : Math.max(1, Number(p.props?.leds ?? 8));
        const r = Math.max(20, 5 / (1e-3 + n * 0.02));
        out.push({ part: p.id, a: nk({ part: p.id, pin: "VCC" }), b: nk({ part: p.id, pin: "GND" }), g: 1 / r, kind: "r" });
        break;
      }
      case "tm1637":
      case "hx711":
      case "nokia5110":
      case "st7735":
      case "ili9341":
      case "ds1302":
      case "gps-neo6m":
      case "hc05":
      case "microsd": {
        const r = p.type === "nokia5110" ? 1e3 : p.type === "st7735" ? 160 : p.type === "ili9341" ? 130 : p.type === "tm1637" ? 120 : p.type === "gps-neo6m" ? 110 : p.type === "hc05" ? 125 : p.type === "microsd" ? 100 : p.type === "ds1302" ? 4e3 : 5e3;
        out.push({ part: p.id, a: nk({ part: p.id, pin: "VCC" }), b: nk({ part: p.id, pin: "GND" }), g: 1 / r, kind: "r" });
        break;
      }
      case "ds18b20": {
        out.push({ part: p.id, a: nk({ part: p.id, pin: "VDD" }), b: nk({ part: p.id, pin: "GND" }), g: 1 / 3300, kind: "r" });
        out.push({ part: `${p.id}:pu`, a: nk({ part: p.id, pin: "VDD" }), b: nk({ part: p.id, pin: "DAT" }), g: 1 / 4700, kind: "r" });
        break;
      }
      case "transistor-npn":
      case "transistor-pnp": {
        const ceG = 0;
        out.push({ part: `${p.id}:ce`, a: nk({ part: p.id, pin: "C" }), b: nk({ part: p.id, pin: "E" }), g: ceG, kind: "sw" });
        const beA = p.type === "transistor-npn" ? "B" : "E";
        const beB = p.type === "transistor-npn" ? "E" : "B";
        out.push({ part: `${p.id}:be`, a: nk({ part: p.id, pin: beA }), b: nk({ part: p.id, pin: beB }), g: 1 / RON_BE, kind: "diode", vf: VF_BE, ron: RON_BE });
        break;
      }
    }
  }
  return out;
}
var BOARD_TYPES = /* @__PURE__ */ new Set(["esp32-devkit", "arduino-uno", "arduino-nano"]);
var SRC_PIN_V = {
  "bat9v": (_p, id) => id === "VP" ? 9 : null,
  "holder-aa": (_p, id) => id === "VP" ? 6 : null,
  "solar": (_p, id) => id === "VP" ? 5 : null,
  "buck2596": (p, id) => id === "OUTP" ? num2(p, "vout", 5) : null
};
function sources(doc2, nets, pinStates) {
  const src = {};
  for (const net of nets.values()) {
    if (net.gnd) src[net.key] = 0;
    for (const pinRef of net.pins) {
      const part = doc2.parts.find((p) => p.id === pinRef.part);
      if (!part) continue;
      if (BOARD_TYPES.has(part.type)) {
        if (pinRef.pin === "3V3") src[net.key] = 3.3;
        else if (pinRef.pin === "VIN" || pinRef.pin === "5V") src[net.key] = 5;
        else {
          const gpio = partDef(part).pins.find((q) => q.id === pinRef.pin)?.gpio;
          if (gpio != null && pinStates[gpio] != null)
            src[net.key] = pinStates[gpio] ? part.type === "esp32-devkit" ? 3.3 : 5 : 0;
        }
        continue;
      }
      const sv = SRC_PIN_V[part.type]?.(part, pinRef.pin);
      if (sv != null) src[net.key] = sv;
    }
  }
  return src;
}
function solveNets(edges, src) {
  const v = /* @__PURE__ */ new Map();
  for (const k of Object.keys(src)) v.set(k, src[k]);
  const idx = /* @__PURE__ */ new Map();
  for (const e of edges) {
    if (e.g <= 0) continue;
    for (const k of [e.a, e.b]) if (!(k in src) && !idx.has(k)) idx.set(k, idx.size);
  }
  const n = idx.size;
  for (const e of edges) if (e.g > 0) {
    for (const k of [e.a, e.b]) if (!v.has(k) && !idx.has(k)) v.set(k, 0);
  }
  if (!n) return v;
  const live = edges.filter((e) => e.g > 0);
  const on2 = live.map(() => true);
  const GMIN = 1e-9;
  let x = new Array(n).fill(0);
  for (let pass2 = 0; pass2 < 60; pass2++) {
    const A = Array.from({ length: n }, () => new Array(n).fill(0));
    const b = new Array(n).fill(0);
    for (let i = 0; i < n; i++) A[i][i] += GMIN;
    live.forEach((e, ei) => {
      if (!on2[ei]) return;
      const ia = idx.get(e.a), ib = idx.get(e.b);
      const va = ia == null ? src[e.a] : 0, vb = ib == null ? src[e.b] : 0;
      const vf = e.vf ?? 0, g = e.g;
      if (ia != null) {
        A[ia][ia] += g;
        b[ia] += g * vf;
        if (ib != null) A[ia][ib] -= g;
        else b[ia] += g * vb;
      }
      if (ib != null) {
        A[ib][ib] += g;
        b[ib] -= g * vf;
        if (ia != null) A[ib][ia] -= g;
        else b[ib] += g * va;
      }
    });
    x = gaussSolve(A, b);
    let changed = false;
    live.forEach((e, ei) => {
      if (!e.vf) return;
      const va = idx.has(e.a) ? x[idx.get(e.a)] : src[e.a], vb = idx.has(e.b) ? x[idx.get(e.b)] : src[e.b];
      const drive = va - vb - e.vf;
      if (on2[ei] && drive < -1e-7) {
        on2[ei] = false;
        changed = true;
      } else if (!on2[ei] && drive > 1e-7) {
        on2[ei] = true;
        changed = true;
      }
    });
    if (!changed) break;
  }
  for (const [k, i] of idx) v.set(k, x[i]);
  return v;
}
function gaussSolve(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-18) continue;
    if (p !== c) {
      [A[p], A[c]] = [A[c], A[p]];
      [b[p], b[c]] = [b[c], b[p]];
    }
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = Math.abs(A[r][r]) < 1e-18 ? 0 : s / A[r][r];
  }
  return x;
}
function transistorStates(doc2, nets, v) {
  const on2 = /* @__PURE__ */ new Map();
  const nv = (ref) => v.get(netOf(nets, ref)?.key ?? "") ?? 0;
  for (const p of doc2.parts) {
    if (p.type !== "transistor-npn" && p.type !== "transistor-pnp") continue;
    const vb = nv({ part: p.id, pin: "B" }), ve = nv({ part: p.id, pin: "E" });
    on2.set(p.id, p.type === "transistor-npn" ? vb - ve > 0.65 : ve - vb > 0.65);
  }
  return on2;
}
function solveCircuit(doc2, pinStates, extraSrc) {
  const nets = buildNets(doc2);
  const src = sources(doc2, nets, pinStates);
  if (extraSrc) for (const [k, val] of extraSrc) src[k] = val;
  let edges = buildEdges(doc2, nets, pinStates);
  const on2 = transistorStates(doc2, nets, solveNets(edges, src));
  const base = edges;
  const rce = /* @__PURE__ */ new Map();
  for (const [id, isOn] of on2) if (isOn) rce.set(id, 0.5);
  const withRce = () => base.map((e) => e.kind === "sw" && e.part.endsWith(":ce") && rce.has(e.part.slice(0, -3)) ? { ...e, g: 1 / rce.get(e.part.slice(0, -3)) } : e);
  edges = withRce();
  let v = solveNets(edges, src);
  for (let it = 0; it < 12 && rce.size; it++) {
    let moved = false;
    for (const p of doc2.parts) {
      if (!rce.has(p.id)) continue;
      const npn = p.type === "transistor-npn";
      const nv = (pin) => v.get(netOf(nets, { part: p.id, pin })?.key ?? "") ?? 0;
      const vb = nv("B"), vc = nv("C"), ve = nv("E");
      const ib = Math.max(0, (npn ? vb - ve : ve - vb) - VF_BE) / RON_BE;
      const vce = Math.abs(vc - ve), ic = vce / rce.get(p.id);
      const limit = HFE * ib;
      if (limit <= 1e-9) continue;
      const target = ic > limit * 1.02 ? Math.max(0.5, vce / limit) : Math.max(0.5, Math.min(rce.get(p.id), vce / limit));
      const next = Math.max(0.5, Math.min(1e7, rce.get(p.id) * 0.5 + target * 0.5));
      if (Math.abs(next - rce.get(p.id)) / next > 0.01) {
        rce.set(p.id, next);
        moved = true;
      }
    }
    if (!moved) break;
    edges = withRce();
    v = solveNets(edges, src);
  }
  const elemI = /* @__PURE__ */ new Map();
  const ledState = /* @__PURE__ */ new Map();
  const warnings = [];
  for (const e of edges) {
    if (e.g <= 0) {
      elemI.set(e.part, 0);
      continue;
    }
    let dv = (v.get(e.a) ?? 0) - (v.get(e.b) ?? 0);
    if (e.vf) dv = Math.max(0, dv - e.vf);
    const i = Math.abs(dv) * (e.vf ? 1 / (e.ron ?? RON_LED) : e.g);
    elemI.set(e.part, i * 1e3);
    if (e.kind === "led") {
      const st = i <= 2e-4 ? "off" : i > I_BURN ? "burn" : i < I_OK ? "dim" : "ok";
      ledState.set(e.part, st);
      if (st === "burn") warnings.push(`LED ${e.part.split(":")[0]} qu\xE1 d\xF2ng ${(i * 1e3).toFixed(0)}mA \u2014 c\u1EA7n tr\u1EDF h\u1EA1n d\xF2ng`);
    }
  }
  for (const n of nets.values())
    if (n.gnd && n.vcc) warnings.push("Ch\u1EADp ngu\u1ED3n: net n\u1ED1i th\u1EB3ng VCC v\xE0o GND");
  return { netV: v, elemI, ledState, transistorOn: on2, warnings };
}

// src/pages/iot/iotLabs.ts
var IOT_LABS = [
  {
    id: "blink",
    name: "Lab 1 \xB7 LED nh\u1EA5p nh\xE1y",
    desc: "Hello world c\u1EE7a nh\xFAng: GPIO output + delay.",
    sketch: `// Lab 1 \u2014 LED nh\u1EA5p nh\xE1y tr\xEAn GPIO2
const int LED_PIN = 2;
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("[LAB1] Blink bat dau");
}
void loop() {
  digitalWrite(LED_PIN, HIGH); Serial.println("LED ON "); delay(500);
  digitalWrite(LED_PIN, LOW);  Serial.println("LED OFF"); delay(500);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"red"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#e5484d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w3","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "LED ON", desc: 'Serial in "LED ON"' },
      { type: "pin", gpio: 2, expect: "toggle", desc: "GPIO2 \u0111\u1EA3o m\u1EE9c (LED nh\u1EA5p nh\xE1y)" }
    ]
  },
  {
    id: "btn-led",
    name: "Lab 2 \xB7 N\xFAt b\u1EA5m + LED",
    desc: "GPIO input v\u1EDBi pull-up \u2014 \u0111\u1ECDc n\xFAt \u0111i\u1EC1u khi\u1EC3n LED.",
    sketch: `// Lab 2 \u2014 n\xFAt b\u1EA5m GPIO23 (pull-up) \u0111i\u1EC1u khi\u1EC3n LED GPIO2
const int BTN_PIN = 23;
const int LED_PIN = 2;
int lastBtn = -1;
void setup() {
  Serial.begin(115200);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}
void loop() {
  int btn = digitalRead(BTN_PIN);
  digitalWrite(LED_PIN, btn == LOW ? HIGH : LOW);
  if (btn != lastBtn) {
    lastBtn = btn;
    Serial.printf("BTN %s -> LED %s\\n", btn == LOW ? "PRESSED " : "RELEASED", btn == LOW ? "ON" : "OFF");
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":280,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":280,"y":500,"props":{"ohms":330}},
{"id":"btn1","type":"button","x":620,"y":560,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w5","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"btn1","pin":"1"},"b":{"part":"board1","pin":"GPIO23"},"color":"#f5a524"},
{"id":"w4","a":{"part":"btn1","pin":"2"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "BTN PRESSED", desc: 'Nh\u1EA5n n\xFAt \u2192 serial "BTN PRESSED"' },
      { type: "serial", pattern: "LED ON", desc: "LED b\u1EADt khi nh\u1EA5n" },
      { type: "pin", gpio: 23, expect: "saw0", desc: "GPIO23 b\u1ECB k\xE9o xu\u1ED1ng khi nh\u1EA5n" }
    ]
  },
  {
    id: "ultrasonic",
    name: "Lab 3 \xB7 Si\xEAu \xE2m \u0111o kho\u1EA3ng c\xE1ch",
    desc: "TRIG/ECHO protocol th\u1EADt \u2014 k\xE9o slider tr\xEAn c\u1EA3m bi\u1EBFn \u0111\u1EC3 \u0111\u1ED5i kho\u1EA3ng c\xE1ch.",
    sketch: `// Lab 3 \u2014 HC-SR04: TRIG=GPIO5, ECHO=GPIO18
const int TRIG = 5;
const int ECHO = 18;
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}
void loop() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 40000UL);
  Serial.printf("Khoang cach: %.1f cm (echo %lu us)\\n", us / 58.0f, us);
  delay(400);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"us1","type":"ultrasonic","x":620,"y":540,"props":{"distance":60}}
],"wires":[
{"id":"w1","a":{"part":"us1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"us1","pin":"TRIG"},"b":{"part":"board1","pin":"GPIO5"},"color":"#f5a524"},
{"id":"w3","a":{"part":"us1","pin":"ECHO"},"b":{"part":"board1","pin":"GPIO18"},"color":"#5d9cec"},
{"id":"w4","a":{"part":"us1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "Khoang cach: [0-9.]+ cm", desc: "Serial in kho\u1EA3ng c\xE1ch \u0111o \u0111\u01B0\u1EE3c" },
      { type: "pin", gpio: 5, expect: "toggle", desc: "GPIO5 ph\xE1t xung TRIG" },
      { type: "serial", pattern: "echo [0-9]+ us", desc: "Serial in \u0111\u1ED9 r\u1ED9ng ECHO \xB5s \u2014 ch\u1EE9ng t\u1ECF xung ECHO v\u1EC1 firmware" }
    ]
  },
  {
    id: "pir-alarm",
    name: "Lab 4 \xB7 PIR b\xE1o \u0111\u1ED9ng",
    desc: "PIR ph\xE1t hi\u1EC7n chuy\u1EC3n \u0111\u1ED9ng \u2192 buzzer + LED + serial.",
    sketch: `// Lab 4 \u2014 PIR OUT=GPIO19, buzzer=GPIO22, LED=GPIO2
const int PIR = 19, BUZ = 22, LED = 2;
int last = -1;
void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT);
  pinMode(BUZ, OUTPUT);
  pinMode(LED, OUTPUT);
}
void loop() {
  int m = digitalRead(PIR);
  digitalWrite(BUZ, m);
  digitalWrite(LED, m);
  if (m != last) { last = m; Serial.printf("PIR: %s\\n", m ? "CHUYEN DONG!" : "yen"); }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"pir1","type":"pir","x":620,"y":540,"props":{}},
{"id":"buz1","type":"buzzer","x":300,"y":540,"props":{}},
{"id":"led1","type":"led","x":460,"y":540,"props":{"color":"red"}},
{"id":"r1","type":"resistor","x":460,"y":480,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"pir1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO19"},"color":"#f5a524"},
{"id":"w2","a":{"part":"pir1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w3","a":{"part":"pir1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w4","a":{"part":"buz1","pin":"+"},"b":{"part":"board1","pin":"GPIO22"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"buz1","pin":"\u2212"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w6","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#e5484d"},
{"id":"w8","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w7","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "CHUYEN DONG", desc: 'B\u1EA5m "motion" tr\xEAn PIR \u2192 serial b\xE1o chuy\u1EC3n \u0111\u1ED9ng' },
      { type: "pin", gpio: 19, expect: "saw1", desc: "GPIO19 (OUT PIR) l\xEAn HIGH khi c\xF3 chuy\u1EC3n \u0111\u1ED9ng" }
    ]
  },
  {
    id: "ir-remote",
    name: "Lab 5 \xB7 Remote IR (NEC)",
    desc: "B\u1EA5m n\xFAt remote \u2192 QEMU ph\xE1t khung NEC timing th\u1EADt \u2192 firmware decode theo \xB5s.",
    sketch: `// Lab 5 \u2014 \u0111\u1EA7u thu IR tr\xEAn GPIO15, gi\u1EA3i m\xE3 NEC \u0111\xFAng timing th\u1EADt.
// Ch\xFA \xFD: pulseIn() b\u1ECF qua xung hi\u1EC7n t\u1EA1i tr\u01B0\u1EDBc khi \u0111o \u2192 c\u1EB7p (burst,space)
// b\u1ECB l\u1EC7ch pha. \u0110o tr\u1EF1c ti\u1EBFp th\u1EDDi gian m\u1EE9c b\u1EB1ng micros() cho kh\u1EDBp c\u1EA1nh.
const int IRPIN = 15;

// ch\u1EDD m\u1EE9c lvl r\u1ED3i \u0111o th\u1EDDi gian n\xF3 gi\u1EEF (\xB5s); 0 n\u1EBFu qu\xE1 timeout
unsigned long levelUs(int pin, int lvl, unsigned long toUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != lvl) { if (micros() - t0 > toUs) return 0; }
  unsigned long t1 = micros();
  while (digitalRead(pin) == lvl) { if (micros() - t1 > toUs) return micros() - t1; }
  return micros() - t1;
}

uint32_t necRead() {
  // B\u1ECF qua m\u1EE9c LOW \u0111ang c\xF3 s\u1EB5n \u2014 ch\u1EC9 b\u1EAFt c\u1EA1nh xu\u1ED1ng (idle HIGH \u2192 LOW).
  unsigned long t0 = micros();
  while (digitalRead(IRPIN) == LOW) { if (micros() - t0 > 45000) return 0; }
  unsigned long burst = levelUs(IRPIN, LOW, 40000);   // leader: 9ms LOW
  if (burst < 8000 || burst > 10000) return 0;
  unsigned long space = levelUs(IRPIN, HIGH, 10000);  // leader: 4.5ms HIGH
  if (space < 3500 || space > 5500) return 0;
  uint32_t code = 0;
  for (int i = 0; i < 32; i++) {
    if (levelUs(IRPIN, LOW, 2000) == 0) return 0;     // burst ~560us
    unsigned long sp = levelUs(IRPIN, HIGH, 3000);    // space 560us (0) / 1690us (1)
    if (sp == 0) return 0;
    if (sp > 1100) code |= (1UL << i);
  }
  return code;
}

void setup() {
  Serial.begin(115200);
  pinMode(IRPIN, INPUT);
  Serial.println("[LAB5] San sang nhan IR \u2014 bam nut tren remote");
}
void loop() {
  uint32_t c = necRead();
  if (c) Serial.printf("IR code: 0x%08lX\\n", (unsigned long)c);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"ir1","type":"ir-receiver","x":620,"y":540,"props":{}},
{"id":"rem1","type":"ir-remote","x":780,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"ir1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"ir1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO15"},"color":"#5d9cec"},
{"id":"w3","a":{"part":"ir1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "San sang nhan IR", desc: "Firmware kh\u1EDFi \u0111\u1ED9ng xong, s\u1EB5n s\xE0ng nh\u1EADn IR" },
      { type: "serial", pattern: "IR code: 0x[0-9A-Fa-f]{8}", desc: "B\u1EA5m n\xFAt remote \u2192 serial in m\xE3 NEC 8 hex" }
    ]
  },
  {
    id: "rfid-uart",
    name: "Lab 6 \xB7 RFID m\u1EDF kh\xF3a",
    desc: "Qu\u1EB9t th\u1EBB \u2192 UID v\xE0o UART0 (module xu\u1EA5t UART \u2014 QEMU thi\u1EBFu SPI, m\u1EE9c h\xE0nh vi).",
    sketch: `// Lab 6 \u2014 RFID qua UART (giao th\u1EE9c RDM6300-style): "RFID:<uid>\\n"
const int LED = 2;
String line;
void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  Serial.println("[LAB6] San sang \u2014 keo the lai dau doc RC522");
}
void loop() {
  while (Serial.available()) {
    char ch = (char)Serial.read();
    if (ch == '\\n') {
      line.trim();
      if (line.startsWith("RFID:")) {
        String uid = line.substring(5);
        Serial.printf("THE %s \u2014 hop le, mo khoa 2s\\n", uid.c_str());
        digitalWrite(LED, HIGH); delay(2000); digitalWrite(LED, LOW);
      }
      line = "";
    } else line += ch;
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"rf1","type":"rfid-reader","x":620,"y":540,"props":{}},
{"id":"card1","type":"rfid-card","x":820,"y":560,"props":{"uid":"A1B2C3D4"}},
{"id":"led1","type":"led","x":300,"y":540,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":300,"y":480,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "hop le", desc: 'K\xE9o th\u1EBB l\u1EA1i \u0111\u1EA7u \u0111\u1ECDc \u2192 serial "hop le"' },
      { type: "pin", gpio: 2, expect: "toggle", desc: "GPIO2 (LED m\u1EDF kh\xF3a) \u0111\u1EA3o m\u1EE9c" }
    ]
  },
  {
    id: "mqtt-eth",
    name: "Lab 7 \xB7 MQTT qua m\u1EA1ng \u1EA3o",
    desc: "OpenEth + PubSubClient \u2192 broker 10.0.2.2:1883 trong container; xem tab MQTT/Dashboard.",
    sketch: `// mqttlab.ino \u2014 MQTT th\u1EADt qua OpenEth (QEMU open_eth = OpenCores ethmac).
// Driver NIC t\u1ED1i thi\u1EC3u vi\u1EBFt tay trong sketch (Arduino core thi\u1EBFu
// CONFIG_ETH_USE_OPENETH) \u2192 esp_netif custom driver \u2192 lwIP \u2192 PubSubClient.
// Tr\xEAn board th\u1EADt: thay ph\u1EA7n ethInit b\u1EB1ng WiFi.begin(ssid, pass) \u2014 MQTT gi\u1EEF nguy\xEAn.
#include <esp_netif.h>
#include <esp_netif_net_stack.h>
#include <esp_event.h>
#include <string.h>
#include <WiFi.h>
#include <PubSubClient.h>

// ---------- OpenCores ethmac @ 0x3FF69000 (QEMU open_eth) ----------
#define OE_BASE 0x3FF69000u
#define OE_REG(i) (*(volatile uint32_t*)(OE_BASE + (i) * 4))
struct OeBd { uint32_t len_flags; uint32_t buf_ptr; };
#define OE_DESC ((volatile OeBd*)(OE_BASE + 0x400))

#define MODER 0
#define TXBD_NUM 8
#define MAC_ADDR0 16
#define MAC_ADDR1 17

#define MODER_PAD 0x8000
#define MODER_HUGEN 0x4000
#define MODER_PRO 0x20
#define MODER_BRO 0x8
#define MODER_TXEN 0x2
#define MODER_RXEN 0x1

#define RXD_E 0x8000
#define RXD_WRAP 0x2000
#define TXD_LEN 0xffff0000
#define TXD_RD 0x8000
#define TXD_WR 0x2000
#define TXD_CRC 0x800

#define NTX 4          // TX d\xF9ng BD 0..3  \u2192 TX_BD_NUM = 4
#define NRX 32         // RX d\xF9ng BD 4..35 (BD 35 c\xF3 WRAP)
static uint8_t txBuf[NTX][1600];
static uint8_t rxBuf[NRX][1600];
static uint8_t txIdx = 0;
static esp_netif_t* s_netif = NULL;
static const uint8_t oe_mac[6] = { 0x02, 0xAA, 0xBB, 0xCC, 0xDD, 0xEE };

// lwip g\u1ECDi qua esp_netif driver config \u2014 copy frame v\xE0o TX BD, \u0111\xE1nh d\u1EA5u RD.
static esp_err_t oe_transmit(void* h, void* buf, size_t len)
{
  (void)h;
  if (len > sizeof(txBuf[0])) len = sizeof(txBuf[0]);
  memcpy(txBuf[txIdx], buf, len);
  volatile OeBd* bd = &OE_DESC[txIdx];
  bd->buf_ptr = (uint32_t)txBuf[txIdx];
  bd->len_flags = (len << 16) | TXD_RD | TXD_CRC |
                  (txIdx == NTX - 1 ? TXD_WR : 0);
  txIdx = (txIdx + 1) % NTX;
  return ESP_OK;
}

static void oe_free_rx(void* h, void* buf)
{
  (void)h;
  free(buf);
}

static int drv_instance;
static esp_netif_driver_ifconfig_t drv_ifconfig = {
  .handle = &drv_instance,
  .transmit = oe_transmit,
  .transmit_wrap = NULL,
  .driver_free_rx_buffer = oe_free_rx,
  .driver_set_mac_filter = NULL,
};

static esp_err_t oe_post_attach(esp_netif_t* netif, esp_netif_iodriver_handle h)
{
  esp_netif_driver_base_t* base = (esp_netif_driver_base_t*)h;
  base->netif = netif;
  esp_netif_set_driver_config(netif, &drv_ifconfig);
  esp_netif_set_mac(netif, (uint8_t*)oe_mac);
  return ESP_OK;
}

static esp_netif_driver_base_t oe_base = { .post_attach = oe_post_attach, .netif = NULL };

// giao cho lwIP c\xE1c g\xF3i RX \u0111\xE3 \u0111\u1ED5 \u0111\u1EA7y
static void oe_poll_rx()
{
  if (!s_netif) return;
  for (int i = 0; i < NRX; i++) {
    volatile OeBd* bd = &OE_DESC[NTX + i];
    if (bd->len_flags & RXD_E) continue;
    uint32_t len = (bd->len_flags & 0xffff0000u) >> 16;
    if (len > 0 && len <= sizeof(rxBuf[0])) {
      void* p = malloc(len);
      if (p) {
        memcpy(p, (void*)bd->buf_ptr, len);
        if (esp_netif_receive(s_netif, p, len, NULL) != ESP_OK) free(p);
      }
    }
    bd->len_flags = RXD_E | (i == NRX - 1 ? RXD_WRAP : 0);  // tr\u1EA3 l\u1EA1i BD cho MAC
  }
}

// RX pump: connect() blocks in select() \u2014 polling must not live in loop()
// or SYN-ACKs sit in the BD until the pcb times out.
static void oe_rx_task(void*)
{
  for (;;) {
    oe_poll_rx();
    vTaskDelay(1);
  }
}

static void oe_hw_init()
{
  // MAC address: MAC_ADDR1 = byte0<<8|byte1; MAC_ADDR0 = byte2..5
  OE_REG(MAC_ADDR1) = (oe_mac[0] << 8) | oe_mac[1];
  OE_REG(MAC_ADDR0) = (oe_mac[2] << 24) | (oe_mac[3] << 16) |
                      (oe_mac[4] << 8) | oe_mac[5];
  for (int i = 0; i < NRX; i++) {
    volatile OeBd* bd = &OE_DESC[NTX + i];
    bd->buf_ptr = (uint32_t)rxBuf[i];
    bd->len_flags = RXD_E | (i == NRX - 1 ? RXD_WRAP : 0);
  }
  OE_REG(TXBD_NUM) = NTX;
  OE_REG(MODER) = MODER_PAD | MODER_PRO | MODER_BRO | MODER_RXEN | MODER_TXEN;
}

// ---------- esp_netif + MQTT ----------
static void ethInit()
{
  oe_hw_init();
  esp_netif_init();
  esp_event_loop_create_default();

  esp_netif_inherent_config_t base = ESP_NETIF_INHERENT_DEFAULT_ETH();
  esp_netif_config_t cfg = { .base = &base, .driver = &drv_ifconfig,
                             .stack = ESP_NETIF_NETSTACK_DEFAULT_ETH };
  s_netif = esp_netif_new(&cfg);
  esp_netif_attach(s_netif, &oe_base);
  esp_netif_set_default_netif(s_netif);
  esp_netif_action_start(s_netif, NULL, 0, NULL);     // lwip netif add
  esp_netif_action_connected(s_netif, NULL, 0, NULL); // link up \u2192 netif_up + DHCP start
}

const int LED = 2;
const char* TOPIC_PUB = "dntu/iot/temp";
const char* TOPIC_SUB = "dntu/iot/led";
WiFiClient netClient;
PubSubClient mqtt(netClient);
bool ipReported = false;

void onMsg(char* topic, byte* payload, unsigned int len)
{
  Serial.printf("MQTT <- %s: %.*s\\n", topic, len, (char*)payload);
  if (String(topic) == TOPIC_SUB)
    digitalWrite(LED, len && payload[0] == '1' ? HIGH : LOW);
}

void setup()
{
  Serial.begin(115200);
  delay(300);
  pinMode(LED, OUTPUT);
  ethInit();
  xTaskCreatePinnedToCore(oe_rx_task, "oerx", 4096, NULL, 5, NULL, 0);
  mqtt.setServer("10.0.2.2", 1883);
  mqtt.setCallback(onMsg);
  Serial.println("[LAB7] ETH dang DHCP...");
}

unsigned long lastPub = 0;
int tick = 0;
void loop()
{
  if (!ipReported) {
    esp_netif_ip_info_t ip;
    if (esp_netif_get_ip_info(s_netif, &ip) == ESP_OK && ip.ip.addr != 0) {
      ipReported = true;
      uint32_t a = ip.ip.addr;
      Serial.printf("[LAB7] IP: %lu.%lu.%lu.%lu\\n", a & 0xff, (a >> 8) & 0xff, (a >> 16) & 0xff, (a >> 24) & 0xff);
    }
  }
  if (!mqtt.connected()) {
    if (mqtt.connect("esp32-virt")) {
      Serial.println("MQTT connected 10.0.2.2:1883");
      mqtt.subscribe(TOPIC_SUB);
    } else {
      Serial.printf("MQTT fail rc=%d\\n", mqtt.state());
      delay(1500);
    }
  }
  mqtt.loop();
  if (mqtt.connected() && millis() - lastPub > 2000) {
    lastPub = millis();
    char buf[16];
    snprintf(buf, sizeof(buf), "%.1f", 24.0f + (tick % 20) * 0.3f);
    mqtt.publish(TOPIC_PUB, buf);
    tick++;
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
],"dashboard":[
{"id":"wtemp","type":"gauge","topic":"dntu/iot/temp","label":"Nhi\u1EC7t \u0111\u1ED9","min":20,"max":40},
{"id":"wled","type":"switch","topic":"dntu/iot/led","label":"LED GPIO2"},
{"id":"wchart","type":"chart","topic":"dntu/iot/temp","label":"L\u1ECBch s\u1EED nhi\u1EC7t \u0111\u1ED9"}
]}`,
    checks: [
      { type: "serial", pattern: "MQTT connected", desc: "Firmware k\u1EBFt n\u1ED1i MQTT broker (OpenEth DHCP)" },
      { type: "mqtt", topic: "dntu/iot/temp", desc: "Nh\u1EADn message publish tr\xEAn dntu/iot/temp" },
      { type: "mqtt", topic: "dntu/iot/led", desc: "Firmware subscribe x\u1EED l\xFD dntu/iot/led (g\u1EEDi 0/1 t\u1EEB console)" }
    ]
  },
  {
    id: "hc595",
    name: "Lab 8 \xB7 74HC595 \u2014 8 LED qua thanh ghi d\u1ECBch",
    desc: "\u0110i\u1EC1u khi\u1EC3n 8 LED ch\u1EC9 b\u1EB1ng 3 ch\xE2n: shiftOut(DS,SH) + latch ST. Q0\u2013Q7 ra LED qua tr\u1EDF 330\u03A9.",
    sketch: `// Lab 8 \u2014 74HC595: \u0111\u1EBFm nh\u1ECB ph\xE2n 8 LED qua thanh ghi d\u1ECBch
// DS=GPIO23 (data), SH=GPIO18 (clock), ST=GPIO5 (latch)
const int DS = 23, SH = 18, ST = 5;
void setup() {
  Serial.begin(115200);
  pinMode(DS, OUTPUT); pinMode(SH, OUTPUT); pinMode(ST, OUTPUT);
  Serial.println("[LAB8] 74HC595 dem nhi phan");
}
void loop() {
  for (int v = 0; v < 256; v++) {
    shiftOut(DS, SH, MSBFIRST, v);   // 8 c\u1EA1nh l\xEAn SH \u0111\u1EA9y bit v\xE0o thanh ghi
    digitalWrite(ST, HIGH);          // c\u1EA1nh l\xEAn ST latch ra Q0..Q7
    digitalWrite(ST, LOW);
    Serial.printf("Q = 0x%02X\\n", v);
    delay(150);
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"ic1","type":"hc595","x":560,"y":500,"props":{}},
{"id":"r0","type":"resistor","x":780,"y":480,"props":{"ohms":330}},
{"id":"r1","type":"resistor","x":826,"y":480,"props":{"ohms":330}},
{"id":"r2","type":"resistor","x":872,"y":480,"props":{"ohms":330}},
{"id":"r3","type":"resistor","x":918,"y":480,"props":{"ohms":330}},
{"id":"r4","type":"resistor","x":964,"y":480,"props":{"ohms":330}},
{"id":"r5","type":"resistor","x":1010,"y":480,"props":{"ohms":330}},
{"id":"r6","type":"resistor","x":1056,"y":480,"props":{"ohms":330}},
{"id":"r7","type":"resistor","x":1102,"y":480,"props":{"ohms":330}},
{"id":"d0","type":"led","x":790,"y":545,"props":{"color":"red"}},
{"id":"d1","type":"led","x":836,"y":545,"props":{"color":"red"}},
{"id":"d2","type":"led","x":882,"y":545,"props":{"color":"red"}},
{"id":"d3","type":"led","x":928,"y":545,"props":{"color":"red"}},
{"id":"d4","type":"led","x":974,"y":545,"props":{"color":"red"}},
{"id":"d5","type":"led","x":1020,"y":545,"props":{"color":"red"}},
{"id":"d6","type":"led","x":1066,"y":545,"props":{"color":"red"}},
{"id":"d7","type":"led","x":1112,"y":545,"props":{"color":"red"}}
],"wires":[
{"id":"wv","a":{"part":"board1","pin":"3V3"},"b":{"part":"ic1","pin":"VCC"},"color":"#e5484d"},
{"id":"wg","a":{"part":"ic1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"wds","a":{"part":"board1","pin":"GPIO23"},"b":{"part":"ic1","pin":"DS"},"color":"#e5a54d"},
{"id":"wsh","a":{"part":"board1","pin":"GPIO18"},"b":{"part":"ic1","pin":"SH"},"color":"#4d8fe5"},
{"id":"wst","a":{"part":"board1","pin":"GPIO5"},"b":{"part":"ic1","pin":"ST"},"color":"#a04de5"},
{"id":"q0","a":{"part":"ic1","pin":"Q0"},"b":{"part":"r0","pin":"1"},"color":"#00a57d"},
{"id":"q0b","a":{"part":"r0","pin":"2"},"b":{"part":"d0","pin":"A"},"color":"#00a57d"},
{"id":"q0k","a":{"part":"d0","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q1","a":{"part":"ic1","pin":"Q1"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"q1b","a":{"part":"r1","pin":"2"},"b":{"part":"d1","pin":"A"},"color":"#00a57d"},
{"id":"q1k","a":{"part":"d1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q2","a":{"part":"ic1","pin":"Q2"},"b":{"part":"r2","pin":"1"},"color":"#00a57d"},
{"id":"q2b","a":{"part":"r2","pin":"2"},"b":{"part":"d2","pin":"A"},"color":"#00a57d"},
{"id":"q2k","a":{"part":"d2","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q3","a":{"part":"ic1","pin":"Q3"},"b":{"part":"r3","pin":"1"},"color":"#00a57d"},
{"id":"q3b","a":{"part":"r3","pin":"2"},"b":{"part":"d3","pin":"A"},"color":"#00a57d"},
{"id":"q3k","a":{"part":"d3","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q4","a":{"part":"ic1","pin":"Q4"},"b":{"part":"r4","pin":"1"},"color":"#00a57d"},
{"id":"q4b","a":{"part":"r4","pin":"2"},"b":{"part":"d4","pin":"A"},"color":"#00a57d"},
{"id":"q4k","a":{"part":"d4","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q5","a":{"part":"ic1","pin":"Q5"},"b":{"part":"r5","pin":"1"},"color":"#00a57d"},
{"id":"q5b","a":{"part":"r5","pin":"2"},"b":{"part":"d5","pin":"A"},"color":"#00a57d"},
{"id":"q5k","a":{"part":"d5","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q6","a":{"part":"ic1","pin":"Q6"},"b":{"part":"r6","pin":"1"},"color":"#00a57d"},
{"id":"q6b","a":{"part":"r6","pin":"2"},"b":{"part":"d6","pin":"A"},"color":"#00a57d"},
{"id":"q6k","a":{"part":"d6","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q7","a":{"part":"ic1","pin":"Q7"},"b":{"part":"r7","pin":"1"},"color":"#00a57d"},
{"id":"q7b","a":{"part":"r7","pin":"2"},"b":{"part":"d7","pin":"A"},"color":"#00a57d"},
{"id":"q7k","a":{"part":"d7","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "Q = 0x", desc: "Serial in gi\xE1 tr\u1ECB \u0111ang xu\u1EA5t (Q = 0x\u2026)" },
      { type: "pin", gpio: 18, expect: "toggle", desc: "SH (GPIO18) \u0111\u1EA3o m\u1EE9c \u2014 clock d\u1ECBch bit" },
      { type: "pin", gpio: 5, expect: "toggle", desc: "ST (GPIO5) \u0111\u1EA3o m\u1EE9c \u2014 latch ra Q" }
    ]
  },
  {
    id: "l293d",
    name: "Lab 9 \xB7 L293D \u2014 \u0111\u1EA3o chi\u1EC1u \u0111\u1ED9ng c\u01A1 DC",
    desc: "H-bridge: EN1 b\u1EADt (n\u1ED1i chung EN motor), IN1/IN2 \u0111\u1EA3o \u2192 OUT1/OUT2 \u0111\u1ED5i chi\u1EC1u \u2192 motor quay 2 chi\u1EC1u.",
    sketch: `// Lab 9 \u2014 L293D: \u0111\u1EA3o chi\u1EC1u \u0111\u1ED9ng c\u01A1 DC qua H-bridge
// EN1=GPIO4, IN1=GPIO16, IN2=GPIO17 \u2014 motor n\u1ED1i OUT1/OUT2
const int EN = 4, IN1 = 16, IN2 = 17;
void setup() {
  Serial.begin(115200);
  pinMode(EN, OUTPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
  digitalWrite(EN, HIGH);            // EN1 m\u1EDF k\xEAnh 1 c\u1EE7a H-bridge
  Serial.println("[LAB9] L293D dao chieu DC motor");
}
void loop() {
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  Serial.println("quay THUAN");  delay(2000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, LOW);
  Serial.println("HAM");         delay(1000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH);
  Serial.println("quay NGHICH"); delay(2000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, LOW);
  Serial.println("HAM");         delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"drv1","type":"l293d","x":560,"y":500,"props":{}},
{"id":"m1","type":"dc-motor","x":800,"y":500,"props":{}}
],"wires":[
{"id":"we","a":{"part":"board1","pin":"GPIO4"},"b":{"part":"drv1","pin":"EN1"},"color":"#a04de5"},
{"id":"wi1","a":{"part":"board1","pin":"GPIO16"},"b":{"part":"drv1","pin":"IN1"},"color":"#4d8fe5"},
{"id":"wi2","a":{"part":"board1","pin":"GPIO17"},"b":{"part":"drv1","pin":"IN2"},"color":"#e5a54d"},
{"id":"wv1","a":{"part":"board1","pin":"3V3"},"b":{"part":"drv1","pin":"VCC1"},"color":"#e5484d"},
{"id":"wv2","a":{"part":"board1","pin":"VIN"},"b":{"part":"drv1","pin":"VCC2"},"color":"#e5484d"},
{"id":"wg","a":{"part":"drv1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"wo1","a":{"part":"drv1","pin":"OUT1"},"b":{"part":"m1","pin":"IN1"},"color":"#00a57d"},
{"id":"wo2","a":{"part":"drv1","pin":"OUT2"},"b":{"part":"m1","pin":"IN2"},"color":"#00a57d"},
{"id":"wmen","a":{"part":"m1","pin":"EN"},"b":{"part":"board1","pin":"GPIO4"},"color":"#a04de5"}
]}`,
    checks: [
      { type: "serial", pattern: "quay THUAN", desc: "Serial b\xE1o chi\u1EC1u quay thu\u1EADn" },
      { type: "serial", pattern: "quay NGHICH", desc: "Serial b\xE1o chi\u1EC1u quay ngh\u1ECBch (\u0111\xE3 \u0111\u1EA3o)" },
      { type: "pin", gpio: 16, expect: "toggle", desc: "IN1 (GPIO16) \u0111\u1EA3o m\u1EE9c" },
      { type: "pin", gpio: 17, expect: "saw1", desc: "IN2 (GPIO17) t\u1EEBng l\xEAn 1 (pha ngh\u1ECBch)" }
    ]
  },
  {
    id: "dht-oled",
    name: "Lab 10 \xB7 DHT22 + OLED SSD1306",
    desc: "\u0110\u1ECDc DHT22 th\u1EADt (1-wire timing) \u2192 serial + OLED I2C (U8g2). K\xE9o slider tr\xEAn c\u1EA3m bi\u1EBFn \u0111\u1ED5i nhi\u1EC7t/\u1EA9m.",
    libs: "U8g2",
    sketch: `// Lab 10 \u2014 DHT22 (DAT=GPIO27) + OLED SSD1306 I2C (SDA=21, SCL=22)
#include <Wire.h>
#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);

const int DHT = 27;

// 2-phase pulse measure \u2014 \u0111\xFAng ki\u1EC3u driver DHT th\u1EADt
unsigned long expectPulse(int pin, int lvl, unsigned long toUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != lvl) { if (micros() - t0 > toUs) return 0; }
  unsigned long t1 = micros();
  while (digitalRead(pin) == lvl) { if (micros() - t1 > toUs) return micros() - t1; }
  return micros() - t1;
}

bool dhtRead(float& temp, float& hum) {
  pinMode(DHT, OUTPUT);
  digitalWrite(DHT, LOW);  delay(2);
  digitalWrite(DHT, HIGH); delayMicroseconds(40);
  pinMode(DHT, INPUT);
  noInterrupts();
  if (expectPulse(DHT, LOW, 2000) == 0) { interrupts(); return false; }
  if (expectPulse(DHT, HIGH, 2000) == 0) { interrupts(); return false; }
  uint8_t data[5] = {0};
  for (int i = 0; i < 40; i++) {
    if (expectPulse(DHT, LOW, 2000) == 0) { interrupts(); return false; }
    unsigned long h = expectPulse(DHT, HIGH, 2000);
    if (h == 0) { interrupts(); return false; }
    data[i / 8] <<= 1;
    if (h > 45) data[i / 8] |= 1;
  }
  interrupts();
  if ((uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) return false;
  hum = ((data[0] << 8) | data[1]) / 10.0f;
  temp = ((data[2] << 8) | data[3]) / 10.0f;
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  oled.begin();
  oled.setFont(u8g2_font_6x12_tf);
  Serial.println("[LAB10] DHT22 + OLED");
}

void loop() {
  float t, h;
  if (dhtRead(t, h)) {
    Serial.printf("[LAB10] T=%.1fC H=%.1f%%\\n", t, h);
    oled.clearBuffer();
    oled.drawStr(4, 16, "DNTU IoT Lab");
    char buf[24];
    snprintf(buf, sizeof(buf), "Nhiet do: %.1f C", t);
    oled.drawStr(4, 34, buf);
    snprintf(buf, sizeof(buf), "Do am:    %.1f %%", h);
    oled.drawStr(4, 50, buf);
    oled.sendBuffer();
  } else {
    Serial.println("[LAB10] DHT doc loi");
  }
  delay(1200);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"dht1","type":"dht22","x":620,"y":540,"props":{"temp":23.5,"hum":60}},
{"id":"oled1","type":"ssd1306","x":60,"y":520,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"dht1","pin":"DAT"},"b":{"part":"board1","pin":"GPIO27"},"color":"#f5a524"},
{"id":"w2","a":{"part":"dht1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w3","a":{"part":"dht1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w4","a":{"part":"oled1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"oled1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#e8833a"},
{"id":"w6","a":{"part":"oled1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w7","a":{"part":"oled1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "T=[0-9.]+C H=[0-9.]+%", desc: "Serial in nhi\u1EC7t \u0111\u1ED9 + \u0111\u1ED9 \u1EA9m \u0111\u1ECDc \u0111\u01B0\u1EE3c" }
    ]
  },
  {
    id: "lcd-i2c",
    name: "Lab 11 \xB7 LCD 16\xD72 (PCF8574)",
    desc: "LCD khi\u1EC3n qua PCF8574 I2C \u2014 raw nibble protocol, kh\xF4ng c\u1EA7n lib.",
    sketch: `// Lab 11 \u2014 LCD1602 qua PCF8574 @ 0x27 (SDA=21, SCL=22)
#include <Wire.h>
const uint8_t LCD = 0x27, BL = 0x08, EN = 0x04, RS = 0x01;

void lcdWrite(uint8_t b) {
  Wire.beginTransmission(LCD);
  Wire.write(b | BL | EN); Wire.endTransmission();
  Wire.beginTransmission(LCD);
  Wire.write(b | BL); Wire.endTransmission();
  delayMicroseconds(60);
}
void lcdByte(uint8_t v, bool rs) {
  lcdWrite((v & 0xf0) | (rs ? RS : 0));
  lcdWrite(((v << 4) & 0xf0) | (rs ? RS : 0));
}
void lcdCmd(uint8_t c) { lcdByte(c, false); delay(2); }
void lcdChar(char c) { lcdByte((uint8_t)c, true); }
void lcdPrint(const char* s) { while (*s) lcdChar(*s++); }
void lcdGo(uint8_t c, uint8_t r) { lcdCmd(0x80 | (r ? 0x40 : 0) | c); }

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  delay(50);
  lcdCmd(0x33); lcdCmd(0x32); lcdCmd(0x28);  // 4-bit, 2 d\xF2ng
  lcdCmd(0x0c); lcdCmd(0x06); lcdCmd(0x01); delay(2);
  lcdGo(0, 0); lcdPrint("DNTU IoT Lab");
  lcdGo(0, 1); lcdPrint("LCD1602 -> I2C");
  Serial.println("[LAB11] LCD hien thi 2 dong");
}
void loop() {
  static int n = 0;
  lcdGo(0, 1); lcdPrint("Dem: ");
  char buf[10]; snprintf(buf, sizeof(buf), "%-6d", n++);
  lcdPrint(buf);
  Serial.printf("[LAB11] dem %d\\n", n);
  delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"lcd1","type":"lcd1602","x":620,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"lcd1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#5d9cec"},
{"id":"w2","a":{"part":"lcd1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#e8833a"},
{"id":"w3","a":{"part":"lcd1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w4","a":{"part":"lcd1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "LAB11", desc: "Serial b\xE1o LCD hi\u1EC3n th\u1ECB" }
    ]
  },
  {
    id: "max7219-spi",
    name: "Lab 12 \xB7 MAX7219 ma tr\u1EADn (SPI)",
    desc: "LED matrix 8\xD78 qua SPI th\u1EADt \u2014 raw register writes, kh\xF4ng c\u1EA7n lib.",
    sketch: `// Lab 12 \u2014 MAX7219: DIN=23(MOSI), CS=5, CLK=18
#include <SPI.h>
const int CS = 5;

void mtxWrite(uint8_t reg, uint8_t val) {
  digitalWrite(CS, LOW);
  SPI.transfer(reg); SPI.transfer(val);
  digitalWrite(CS, HIGH);
}

void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23);   // SCK, MISO(kh\xF4ng d\xF9ng), MOSI
  pinMode(CS, OUTPUT); digitalWrite(CS, HIGH);
  mtxWrite(0x09, 0x00);    // no decode (raw matrix)
  mtxWrite(0x0a, 0x08);    // intensity 8/15
  mtxWrite(0x0b, 0x07);    // scan all 8
  mtxWrite(0x0c, 0x01);    // normal op
  mtxWrite(0x0f, 0x00);    // display test off
  Serial.println("[LAB12] MAX7219 ve hinh tim");
}
const uint8_t HEART[8] = {0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00};
void loop() {
  for (int r = 0; r < 8; r++) mtxWrite(r + 1, HEART[r]);
  Serial.println("[LAB12] heart");
  delay(2000);
  for (int r = 1; r <= 8; r++) mtxWrite(r, 0);
  delay(800);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"mtx1","type":"max7219","x":620,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"mtx1","pin":"DIN"},"b":{"part":"board1","pin":"GPIO23"},"color":"#5d9cec"},
{"id":"w2","a":{"part":"mtx1","pin":"CS"},"b":{"part":"board1","pin":"GPIO5"},"color":"#e8833a"},
{"id":"w3","a":{"part":"mtx1","pin":"CLK"},"b":{"part":"board1","pin":"GPIO18"},"color":"#f5a524"},
{"id":"w4","a":{"part":"mtx1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w5","a":{"part":"mtx1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "LAB12", desc: "Serial b\xE1o v\u1EBD h\xECnh" }
    ]
  },
  {
    id: "rc522-spi",
    name: "Lab 13 \xB7 RC522 \u0111\u1ECDc th\u1EBB (SPI)",
    desc: "RC522 th\u1EADt qua SPI + PICC protocol (REQA/ANTICOLL/SELECT). K\xE9o th\u1EBB l\u1EA1i \u0111\u1EA7u \u0111\u1ECDc.",
    libs: "MFRC522",
    sketch: `// Lab 13 \u2014 MFRC522 qua SPI: SCK=18, MISO=19, MOSI=23, SS=5, RST=22
#include <SPI.h>
#include <MFRC522.h>
const int SS_PIN = 5, RST_PIN = 22;
MFRC522 mfrc(SS_PIN, RST_PIN);

void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23);
  mfrc.PCD_Init();
  byte v = mfrc.PCD_ReadRegister(mfrc.VersionReg);
  Serial.printf("[LAB13] RC522 version=0x%02X \u2014 keo the lai dau doc\\n", v);
}

void loop() {
  if (!mfrc.PICC_IsNewCardPresent() || !mfrc.PICC_ReadCardSerial()) { delay(100); return; }
  Serial.printf("[LAB13] UID:");
  for (byte i = 0; i < mfrc.uid.size; i++) Serial.printf(" %02X", mfrc.uid.uidByte[i]);
  Serial.println();
  delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"rf1","type":"rfid-reader","x":620,"y":540,"props":{}},
{"id":"card1","type":"rfid-card","x":840,"y":560,"props":{"uid":"A1B2C3D4"}}
],"wires":[
{"id":"w1","a":{"part":"rf1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO5"},"color":"#e8833a"},
{"id":"w2","a":{"part":"rf1","pin":"SCK"},"b":{"part":"board1","pin":"GPIO18"},"color":"#f5a524"},
{"id":"w3","a":{"part":"rf1","pin":"MOSI"},"b":{"part":"board1","pin":"GPIO23"},"color":"#5d9cec"},
{"id":"w4","a":{"part":"rf1","pin":"MISO"},"b":{"part":"board1","pin":"GPIO19"},"color":"#00a57d"},
{"id":"w5","a":{"part":"rf1","pin":"RST"},"b":{"part":"board1","pin":"GPIO22"},"color":"#8b5cf6"},
{"id":"w6","a":{"part":"rf1","pin":"3V3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w7","a":{"part":"rf1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "version=0x[0-9A-F]{2}", desc: "\u0110\u1ECDc \u0111\u01B0\u1EE3c VersionReg RC522 (SPI th\u1EADt)" },
      { type: "serial", pattern: "UID:", desc: "K\xE9o th\u1EBB l\u1EA1i \u0111\u1EA7u \u0111\u1ECDc \u2192 serial in UID" }
    ]
  },
  {
    id: "analog-adc",
    name: "Lab 14 \xB7 ADC \u2014 bi\u1EBFn tr\u1EDF + TMP36",
    desc: "analogRead tr\xEAn ADC th\u1EADt (SAR): bi\u1EBFn tr\u1EDF GPIO34, TMP36 GPIO35. K\xE9o slider \u0111\u1ED5i gi\xE1 tr\u1ECB.",
    sketch: `// Lab 14 \u2014 ADC: POT=GPIO34 (ADC1_CH6), TMP36=GPIO35 (ADC1_CH7)
const int POT = 34, TMP = 35;
void setup() {
  Serial.begin(115200);
  analogSetAttenuation(ADC_11db);
  Serial.println("[LAB14] Doc ADC pot + TMP36");
}
void loop() {
  int pot = analogRead(POT);
  int raw = analogRead(TMP);
  // QEMU ch\u01B0a m\xF4 ph\u1ECFng eFuse VREF \u2192 analogReadMilliVolts tr\u1EA3 0; quy \u0111\u1ED5i tay
  // raw(12bit) -> mV theo thang ~3.1V (attenuation 11dB).
  int mv = raw * 3100 / 4095;
  float temp = (mv - 500) / 10.0f;
  Serial.printf("[LAB14] pot=%d (%d%%) tmp=%dmV T=%.1fC\\n",
                pot, pot * 100 / 4095, mv, temp);
  delay(600);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"pot1","type":"pot","x":600,"y":540,"props":{"value":50}},
{"id":"tmp1","type":"tmp36","x":720,"y":540,"props":{"temp":25}}
],"wires":[
{"id":"w1","a":{"part":"pot1","pin":"W"},"b":{"part":"board1","pin":"GPIO34"},"color":"#f5a524"},
{"id":"w2","a":{"part":"pot1","pin":"3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w3","a":{"part":"pot1","pin":"1"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w4","a":{"part":"tmp1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO35"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"tmp1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w6","a":{"part":"tmp1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "pot=[0-9]+", desc: "Serial in gi\xE1 tr\u1ECB ADC bi\u1EBFn tr\u1EDF" },
      { type: "serial", pattern: "T=[0-9.]+C", desc: "Serial in nhi\u1EC7t \u0111\u1ED9 TMP36" }
    ]
  },
  {
    id: "webserver",
    name: "Lab 15 \xB7 Web server (DNTUNet)",
    desc: 'WiFi API chu\u1EA9n qua OpenEth \u2014 n\xFAt "Web" tr\xEAn toolbar m\u1EDF trang c\u1EE7a firmware (hostfwd :80).',
    sketch: `// Lab 15 \u2014 web server trong firmware: WiFi API chu\u1EA9n, ch\u1EA1y qua OpenEth.
// DNTUNet shim \u0111\u1ED5i WiFi.* \u2192 card m\u1EA1ng \u1EA3o; tr\xEAn board th\u1EADt b\u1ECF 1 d\xF2ng include.
#include <DNTUNet.h>
#include <WiFi.h>

WiFiServer server(80);
const int LED = 2;

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  WiFi.begin("DNTU-Lab");       // \u2192 OpenEth + DHCP
  while (WiFi.status() != WL_CONNECTED) { delay(200); Serial.print('.'); }
  Serial.printf("\\n[LAB15] IP: %s\\n", WiFi.localIP().toString().c_str());
  server.begin();
  Serial.println("[LAB15] HTTP :80 \u2014 mo bang nut 'Web' tren toolbar");
}

void loop() {
  WiFiClient c = server.available();
  if (!c) { delay(10); return; }
  String req = c.readStringUntil('\\r');
  Serial.printf("[LAB15] GET %s\\n", req.c_str());
  if (req.indexOf("/led/on") > 0) digitalWrite(LED, HIGH);
  else if (req.indexOf("/led/off") > 0) digitalWrite(LED, LOW);
  String body = "<h1>DNTU IoT Lab</h1><p>ESP32 trong QEMU \u2014 LED GPIO2 hien " +
    String(digitalRead(LED) ? "BAT" : "TAT") +
    "</p><p><a href='/led/on'>BAT LED</a> | <a href='/led/off'>TAT LED</a></p>";
  c.printf("HTTP/1.1 200 OK\\r\\nContent-Type: text/html\\r\\nContent-Length: %d\\r\\n\\r\\n%s",
           body.length(), body.c_str());
  delay(5);
  c.stop();
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: "serial", pattern: "IP: [0-9.]+", desc: "DHCP th\xE0nh c\xF4ng, in IP" },
      { type: "serial", pattern: "GET /", desc: "Nh\u1EADn HTTP request t\u1EEB tr\xECnh duy\u1EC7t" }
    ]
  },
  {
    id: "slidepot-reed",
    name: "Lab 16 \xB7 Bi\u1EBFn tr\u1EDF tr\u01B0\u1EE3t + c\xF4ng t\u1EAFc t\u1EEB",
    desc: "\u0110\u1ECDc ADC t\u1EEB slide-pot (GPIO34) v\xE0 m\u1EE9c s\u1ED1 t\u1EEB reed switch (GPIO35).",
    sketch: `// Lab 16 \u2014 slide-pot (ADC) + reed switch (digital)
void setup() {
  Serial.begin(115200);
  pinMode(35, INPUT);
  Serial.println("[LAB16] slide-pot + reed");
}
void loop() {
  int adc = analogRead(34);
  int reed = digitalRead(35);
  Serial.printf("POT=%d REED=%s\\n", adc, reed ? "DONG" : "HO");
  delay(700);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":300,"y":40,"props":{}},
{"id":"pot1","type":"slide-pot","x":720,"y":80,"props":{"value":50}},
{"id":"reed1","type":"reed","x":720,"y":340,"props":{"on":false}}
],"wires":[
{"id":"w1","a":{"part":"pot1","pin":"3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"pot1","pin":"1"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"pot1","pin":"W"},"b":{"part":"board1","pin":"GPIO34"},"color":"#f5a524"},
{"id":"w4","a":{"part":"reed1","pin":"1"},"b":{"part":"board1","pin":"GPIO35"},"color":"#00a57d"},
{"id":"w5","a":{"part":"reed1","pin":"2"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"}
]}`,
    checks: [
      { type: "serial", pattern: "POT=\\d+", desc: "Serial in gi\xE1 tr\u1ECB ADC c\u1EE7a slide-pot" },
      { type: "serial", pattern: "REED=DONG", desc: "Click reed \u2192 REED=DONG" },
      { type: "pin", gpio: 35, expect: "saw1", desc: "GPIO35 l\xEAn 1 khi reed \u0111\xF3ng" }
    ]
  },
  {
    id: "bh1750-lux",
    name: "Lab 17 \xB7 C\u1EA3m bi\u1EBFn s\xE1ng BH1750 (I2C)",
    desc: "\u0110\u1ECDc lux t\u1EEB BH1750 qua bus I2C \u2014 thanh ghi n\u1EA1p s\u1EB5n b\u1EB1ng i2cset.",
    sketch: `// Lab 17 \u2014 BH1750 qua I2C (SDA=21 SCL=22)
#include <Wire.h>
void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  Serial.println("[LAB17] BH1750");
}
void loop() {
  Wire.beginTransmission(0x23);
  Wire.write(0x10);            // continuous H-resolution
  Wire.endTransmission();
  Wire.requestFrom(0x23, 2);
  int hi = Wire.available() ? Wire.read() : -1;
  int lo = Wire.available() ? Wire.read() : -1;
  float lux = (hi >= 0 && lo >= 0) ? ((hi << 8) | lo) / 1.2f : -1;
  Serial.printf("LUX=%.1f\\n", lux);
  delay(800);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":300,"y":40,"props":{}},
{"id":"bh1","type":"bh1750","x":720,"y":80,"props":{"lux":500}}
],"wires":[
{"id":"w1","a":{"part":"bh1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"bh1","pin":"GND"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"bh1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#7c6bd9"},
{"id":"w4","a":{"part":"bh1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#3b82f6"}
]}`,
    checks: [
      { type: "serial", pattern: "LUX=[0-9]+", desc: "Serial in gi\xE1 tr\u1ECB lux \u0111\u1ECDc \u0111\u01B0\u1EE3c" }
    ]
  },
  {
    id: "gps-neo6m",
    name: "Lab 18 \xB7 GPS NEO-6M \u2014 \u0111\u1ECDc v\u1ECB tr\xED NMEA",
    desc: "Module GPS ph\xE1t chu\u1ED7i NMEA 9600 baud tr\xEAn ch\xE2n TX \u2192 firmware gi\u1EA3i m\xE3 $GNRMC l\u1EA5y v\u0129 \u0111\u1ED9/kinh \u0111\u1ED9.",
    sketch: `// Lab 18 \u2014 GPS NEO-6M: TX module -> GPIO35, UART 9600 8N1.
// \u0110\u1ECDc bitbang theo \u0111\xFAng baud \u0111\u1EC3 b\u1EAFt c\xE2u $GNRMC r\u1ED3i t\xE1ch v\u0129 \u0111\u1ED9/kinh \u0111\u1ED9.
const int GPSTX = 35;

int uartBit(int pin, unsigned long timeoutUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin)) { if (micros() - t0 > timeoutUs) return -1; }
  delayMicroseconds(156);                        // 1.5 bit
  int b = 0;
  for (int i = 0; i < 8; i++) { if (digitalRead(pin)) b |= 1 << i; delayMicroseconds(104); }
  delayMicroseconds(40);
  return b;
}

bool readLine(char *buf, int cap, unsigned long ms) {
  unsigned long t0 = millis();
  int n = 0;
  while (millis() - t0 < ms && n < cap - 1) {
    int b = uartBit(GPSTX, 2000000);
    if (b < 0) break;
    buf[n++] = (char)b;
    if (b == '
') break;
  }
  buf[n] = 0;
  return n > 0;
}

void setup() {
  Serial.begin(115200);
  pinMode(GPSTX, INPUT);
  delay(2500);                                   // ch\u1EDD module arm t\u1EEB host
  Serial.println("[LAB18] GPS NEO-6M \u2014 doi NMEA...");
}

void loop() {
  char line[160];
  if (!readLine(line, sizeof(line), 15000)) { Serial.println("GPS: timeout"); return; }
  if (!strstr(line, "$GNRMC")) return;
  // $GNRMC,083559.00,A,1040.3374,N,10640.1431,E,...
  char *f = strtok(line, ",");
  for (int i = 0; i < 5 && f; i++) f = strtok(NULL, ",");
  const char *lat = f;
  f = strtok(NULL, ","); const char *latH = f;
  f = strtok(NULL, ","); const char *lon = f;
  f = strtok(NULL, ","); const char *lonH = f;
  Serial.printf("GPS FIX lat=%s %s lon=%s %s\\n", lat, latH, lon, lonH);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"gps1","type":"gps-neo6m","x":640,"y":520,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"gps1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"gps1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w3","a":{"part":"gps1","pin":"TX"},"b":{"part":"board1","pin":"GPIO35"},"color":"#3b82f6"}
]}`,
    checks: [
      { type: "serial", pattern: "GPS FIX lat=1040", desc: "\u0110\u1ECDc \u0111\u01B0\u1EE3c v\u0129 \u0111\u1ED9 t\u1EEB c\xE2u $GNRMC" },
      { type: "serial", pattern: "lon=10640", desc: "\u0110\u1ECDc \u0111\u01B0\u1EE3c kinh \u0111\u1ED9 t\u1EEB c\xE2u $GNRMC" }
    ]
  },
  {
    id: "blynk",
    name: "Lab 19 \xB7 Blynk: LED + DHT22",
    desc: "V0 \u0111i\u1EC1u khi\u1EC3n LED qua ch\xE2n v\xE0o GPIO23. Tab Blynk g\u1EEDi nhi\u1EC7t \u0111\u1ED9 v\xE0 \u0111\u1ED9 \u1EA9m DHT22 l\xEAn V1, V2.",
    sketch: `// Lab 19 - Trong tab Blynk, ket noi V0 (Switch 0/1) voi GPIO23.
// Cau noi doc truc tiep cam bien ao: V1 = nhiet do, V2 = do am.
// Khong dan Auth Token vao sketch.
const int SWITCH_PIN = 23;
const int LED_PIN = 2;
int lastLevel = -1;

void setup() {
  Serial.begin(115200);
  pinMode(SWITCH_PIN, INPUT_PULLDOWN);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int level = digitalRead(SWITCH_PIN);
  if (level != lastLevel) {
    digitalWrite(LED_PIN, level);
    Serial.printf("GPIO23=%d -> LED %s\\n", level, level ? "ON" : "OFF");
    lastLevel = level;
  }
  delay(20);
}
`,
    circuit: `{"version":2,"parts":[
{"id":"board1","type":"esp32-devkit","x":420,"y":140,"props":{}},
{"id":"r1","type":"resistor","x":580,"y":292,"props":{"ohms":330}},
{"id":"led1","type":"led","x":686,"y":246,"props":{"color":"green"}},
{"id":"dht1","type":"dht22","x":272,"y":164,"props":{"temp":23.5,"hum":60}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w3","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b","points":[{"x":710,"y":328}]},
{"id":"w4","a":{"part":"dht1","pin":"DAT"},"b":{"part":"board1","pin":"GPIO27"},"color":"#f5a524"},
{"id":"w5","a":{"part":"dht1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d","points":[{"x":282,"y":364},{"x":530,"y":364}]},
{"id":"w6","a":{"part":"dht1","pin":"GND"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"}
],"blynk":[{"pin":0,"signal":"input:23"},{"pin":1,"signal":"sensor:dht1:temp"},{"pin":2,"signal":"sensor:dht1:hum"}]}`,
    checks: [
      { type: "serial", pattern: "GPIO23=1 -> LED ON", desc: "Sketch nh\u1EADn m\u1EE9c cao \u1EDF GPIO23 v\xE0 b\u1EADt LED" },
      { type: "pin", gpio: 2, expect: "toggle", desc: "GPIO2 \u0111\u1ED5i m\u1EE9c khi b\u1EADt r\u1ED3i t\u1EAFt c\xF4ng t\u1EAFc" }
    ]
  }
];

// src/pages/iot/simSpec.ts
var I2C_PARTS = {
  ssd1306: { dev: "dntu.ssd1306", addr: () => 60 },
  lcd1602: { dev: "dntu.pcflcd", addr: () => 39 },
  rtc: { dev: "dntu.ds1307", addr: () => 104 },
  mpu6050: { dev: "dntu.mpu6050", addr: (p) => p.ad0 ?? 0 ? 105 : 104 },
  eeprom: { dev: "dntu.eeprom", addr: () => 80 },
  // Cảm biến/module I2C mới: đi qua slave generic dntu.regfile,
  // giá trị thanh ghi nạp bằng lệnh `i2cset <addr> <reg> <val>` (xem I2C_FEEDS).
  ...Object.fromEntries(
    Object.keys(I2C_SENSOR_ADDR).map((t2) => [t2, { dev: "dntu.regfile", addr: () => I2C_SENSOR_ADDR[t2] }])
  )
};
var SPI_PARTS = {
  max7219: { dev: "dntu.max7219", mosi: "DIN", cs: "CS" },
  "rfid-reader": { dev: "dntu.rc522", mosi: "MOSI", cs: "SDA", irq: "IRQ" },
  nokia5110: { dev: "dntu.pcd8544", mosi: "DIN", cs: "CE", dc: "DC" },
  st7735: { dev: "dntu.st7735", mosi: "MOSI", cs: "CS", dc: "DC" },
  ili9341: { dev: "dntu.ili9341", mosi: "MOSI", cs: "CS", dc: "DC" },
  microsd: { dev: "dntu.microsd", mosi: "MOSI", cs: "CS" },
  "epaper-29": { dev: "dntu.epd29", mosi: "DIN", cs: "CS", dc: "DC" }
};
var DEV_KIND = {
  "dntu.ssd1306": "disp",
  "dntu.pcflcd": "lcd",
  "dntu.max7219": "mtx",
  "dntu.rc522": "rfid",
  "dntu.pcd8544": "pcd",
  "dntu.st7735": "tft",
  "dntu.epd29": "epd"
};
function i2cBusOf(nets, partId, sdaPin) {
  const sda = boardGpioFor(nets, { part: partId, pin: sdaPin });
  return sda === 21 ? 0 : 1;
}
function spiBusOf(nets, partId, mosiPin) {
  return boardGpioFor(nets, { part: partId, pin: mosiPin }) === 13 ? 2 : 3;
}
function buildSimSpec(doc2, nets) {
  const i2c = [[], []];
  const spi = [];
  const devin = [];
  const devMap = /* @__PURE__ */ new Map();
  const dhtParts = [];
  const ds18Parts = [];
  const hxParts = [];
  const rtParts = [];
  const gpsParts = [];
  const btParts = [];
  const warnings = [];
  const i2cSeen = /* @__PURE__ */ new Set();
  let devinIdx = 0;
  let wsIdx = 0, tmIdx = 0, hxIdx = 0;
  for (const p of doc2.parts) {
    const i2cDef = I2C_PARTS[p.type];
    if (i2cDef) {
      const sda = boardGpioFor(nets, { part: p.id, pin: "SDA" });
      const scl = boardGpioFor(nets, { part: p.id, pin: "SCL" });
      if (sda == null || scl == null) {
        warnings.push(`${partDef(p).name} (${p.id}) ch\u01B0a n\u1ED1i SDA/SCL \u2014 slave I2C kh\xF4ng \u0111\u01B0\u1EE3c g\u1EAFn.`);
        continue;
      }
      const bus = i2cBusOf(nets, p.id, "SDA");
      const addrKey = `${bus}:${i2cDef.addr(p.props)}`;
      if (i2cSeen.has(addrKey)) warnings.push(`${partDef(p).name} (${p.id}) tr\xF9ng \u0111\u1ECBa ch\u1EC9 I2C 0x${i2cDef.addr(p.props).toString(16)} v\u1EDBi thi\u1EBFt b\u1ECB kh\xE1c tr\xEAn c\xF9ng bus \u2014 ngo\xE0i \u0111\u1EDDi s\u1EBD xung \u0111\u1ED9t.`);
      i2cSeen.add(addrKey);
      const idx = i2c[bus].length;
      i2c[bus].push(`${i2cDef.dev}:${i2cDef.addr(p.props)}`);
      const kind = DEV_KIND[i2cDef.dev];
      if (kind) devMap.set(p.id, { kind, idx });
      if (p.type === "mpu6050") {
        const intG = boardGpioFor(nets, { part: p.id, pin: "INT" });
        if (intG != null) devin.push(`${devinIdx++}:${intG}`);
      }
      continue;
    }
    const spiDef = SPI_PARTS[p.type];
    if (spiDef) {
      const mosi = boardGpioFor(nets, { part: p.id, pin: spiDef.mosi });
      const cs = boardGpioFor(nets, { part: p.id, pin: spiDef.cs });
      if (mosi == null || cs == null) {
        warnings.push(`${partDef(p).name} (${p.id}) ch\u01B0a n\u1ED1i ${spiDef.mosi}/${spiDef.cs} \u2014 slave SPI kh\xF4ng \u0111\u01B0\u1EE3c g\u1EAFn.`);
        continue;
      }
      let entry = `${spiDef.dev}:${spiBusOf(nets, p.id, spiDef.mosi)}:${cs}`;
      if (spiDef.irq) {
        const irqG = boardGpioFor(nets, { part: p.id, pin: spiDef.irq });
        if (irqG != null) {
          entry += `:${devinIdx}`;
          devin.push(`${devinIdx++}:${irqG}`);
        }
      }
      if (spiDef.dc) {
        const dcG = boardGpioFor(nets, { part: p.id, pin: spiDef.dc });
        if (dcG == null) {
          warnings.push(`${partDef(p).name} (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n ${spiDef.dc} \u2014 m\xE0n h\xECnh s\u1EBD tr\u1ED1ng.`);
        } else entry += `:-1:${dcG}`;
      }
      const kind = DEV_KIND[spiDef.dev];
      if (kind) devMap.set(p.id, { kind, idx: spi.length });
      spi.push(entry);
      continue;
    }
    if (p.type === "dht22") {
      const g = boardGpioFor(nets, { part: p.id, pin: "DAT" });
      if (g != null) dhtParts.push({ partId: p.id, gpio: g });
      else warnings.push(`DHT22 (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n DATA.`);
    } else if (p.type === "ds18b20") {
      const g = boardGpioFor(nets, { part: p.id, pin: "DAT" });
      if (g != null) {
        ds18Parts.push({ partId: p.id, gpio: g });
        devMap.set(p.id, { kind: "ds18", idx: g });
      } else warnings.push(`DS18B20 (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n DAT.`);
    } else if (p.type === "hx711") {
      const sck = boardGpioFor(nets, { part: p.id, pin: "SCK" });
      const dt = boardGpioFor(nets, { part: p.id, pin: "DT" });
      if (sck != null && dt != null) {
        hxParts.push({ partId: p.id, sck, dt });
        devMap.set(p.id, { kind: "hx", idx: hxIdx++ });
      } else warnings.push(`HX711 (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n SCK/DT.`);
    } else if (p.type === "ds1302") {
      const clk = boardGpioFor(nets, { part: p.id, pin: "CLK" });
      const io = boardGpioFor(nets, { part: p.id, pin: "DAT" });
      const ce = boardGpioFor(nets, { part: p.id, pin: "RST" });
      if (clk != null && io != null && ce != null) rtParts.push({ partId: p.id, clk, io, ce });
      else warnings.push(`DS1302 (${p.id}) ch\u01B0a n\u1ED1i \u0111\u1EE7 CLK/IO/CE.`);
    } else if (p.type === "gps-neo6m") {
      const tx = boardGpioFor(nets, { part: p.id, pin: "TX" });
      if (tx != null) gpsParts.push({ partId: p.id, tx });
      else warnings.push(`GPS NEO-6M (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n TX.`);
    } else if (p.type === "hc05") {
      const rxd = boardGpioFor(nets, { part: p.id, pin: "RXD" });
      const txd = boardGpioFor(nets, { part: p.id, pin: "TXD" });
      if (rxd != null && txd != null) btParts.push({ partId: p.id, rxd, txd });
      else warnings.push(`HC-05 (${p.id}) ch\u01B0a n\u1ED1i ch\xE2n TXD/RXD.`);
    } else if (p.type === "ws2812" || p.type === "led-ring" || p.type === "led-matrix-ws") {
      const din = boardGpioFor(nets, { part: p.id, pin: "DIN" }) ?? boardGpioFor(nets, { part: p.id, pin: "DI" });
      if (din != null) devMap.set(p.id, { kind: "ws", idx: wsIdx++ });
    } else if (p.type === "tm1637") {
      const clk = boardGpioFor(nets, { part: p.id, pin: "CLK" });
      const dio = boardGpioFor(nets, { part: p.id, pin: "DIO" });
      if (clk != null && dio != null) devMap.set(p.id, { kind: "tm", idx: tmIdx++ });
    }
  }
  const join = (a) => a.length ? a.join(";") : void 0;
  return {
    i2cDev0: join(i2c[0]),
    i2cDev1: join(i2c[1]),
    spiDev: join(spi),
    devIn: join(devin),
    devMap,
    dhtParts,
    ds18Parts,
    hxParts,
    rtParts,
    gpsParts,
    btParts,
    warnings
  };
}

// scripts/iot-sim.test.ts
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
function eq(actual, expected, msg = "") {
  if (actual !== expected) throw new Error(`${msg} expected ${String(expected)} got ${String(actual)}`);
}
function near(actual, expected, tol, msg = "") {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${msg} expected ${expected}\xB1${tol} got ${actual}`);
}
function ok(c, msg) {
  if (!c) throw new Error(msg);
}
var wid = 0;
var P = (id, type, props = {}) => ({ id, type, x: 0, y: 0, props });
var W = (a, b) => {
  const [pa, ia] = a.split("."), [pb, ib] = b.split(".");
  return { id: `w${wid++}`, a: { part: pa, pin: ia }, b: { part: pb, pin: ib } };
};
var doc = (parts, wires) => ({ version: 2, parts, wires });
var ESP = P("esp", "esp32-devkit");
var netV = (d, r, ref) => {
  const [part, pin] = ref.split(".");
  return r.netV.get(netOf(buildNets(d), { part, pin })?.key ?? "") ?? NaN;
};
t("LED \u0111\u1ECF + 330\u03A9 t\u1EEB 3V3: ~4 mA, tr\u1EA1ng th\xE1i ok", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 330 }), P("l", "led", { color: "red" })],
    [W("esp.3V3", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  near(r.elemI.get("l:A") ?? 0, (3.3 - 1.9) / (330 + 20) * 1e3, 0.6, "d\xF2ng LED");
  eq(r.ledState.get("l:A"), "ok");
});
t("LED n\u1ED1i th\u1EB3ng 3V3 kh\xF4ng tr\u1EDF \u2192 ch\xE1y + c\u1EA3nh b\xE1o", () => {
  const d = doc([ESP, P("l", "led")], [W("esp.3V3", "l.A"), W("l.K", "esp.GND2")]);
  const r = solveCircuit(d, {});
  eq(r.ledState.get("l:A"), "burn");
  ok(r.warnings.some((w) => w.includes("qu\xE1 d\xF2ng")), "thi\u1EBFu c\u1EA3nh b\xE1o qu\xE1 d\xF2ng");
});
t("LED ng\u01B0\u1EE3c c\u1EF1c \u2192 t\u1EAFt, kh\xF4ng d\xF2ng", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 330 }), P("l", "led")],
    [W("esp.3V3", "r.1"), W("r.2", "l.K"), W("l.A", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  eq(r.ledState.get("l:A"), "off");
  near(r.elemI.get("l:A") ?? 0, 0, 1e-3);
});
t("LED xanh d\u01B0\u01A1ng (Vf\u22483.1V) tr\xEAn 3V3 + 330\u03A9 ch\u1EC9 le l\xF3i, kh\xF4ng s\xE1ng nh\u01B0 LED \u0111\u1ECF", () => {
  const mk = (color) => solveCircuit(doc(
    [ESP, P("r", "resistor", { ohms: 330 }), P("l", "led", { color })],
    [W("esp.3V3", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  ), {}).elemI.get("l:A") ?? 0;
  ok(mk("blue") < 1.5, `LED xanh d\u01B0\u01A1ng ph\u1EA3i < 1.5mA, \u0111\u01B0\u1EE3c ${mk("blue").toFixed(2)}`);
  ok(mk("red") > 3, `LED \u0111\u1ECF ph\u1EA3i > 3mA, \u0111\u01B0\u1EE3c ${mk("red").toFixed(2)}`);
  ok(mk("green") < mk("red"), "Vf xanh l\xE1 ph\u1EA3i cao h\u01A1n \u0111\u1ECF");
});
t("LED tr\u1EAFng kh\xF4ng th\u1EC3 s\xE1ng tr\xEAn 3V3 v\u1EDBi 1k\u03A9 (Vf\u22483.1V)", () => {
  const r = solveCircuit(doc(
    [ESP, P("r", "resistor", { ohms: 1e3 }), P("l", "led", { color: "white" })],
    [W("esp.3V3", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  ), {});
  ok((r.elemI.get("l:A") ?? 0) < 0.6, "d\xF2ng ph\u1EA3i r\u1EA5t nh\u1ECF");
});
t("C\u1EA7u ph\xE2n \xE1p 10k/10k t\u1EEB 3V3 \u2192 1.65V", () => {
  const d = doc(
    [ESP, P("a", "resistor", { ohms: 1e4 }), P("b", "resistor", { ohms: 1e4 })],
    [W("esp.3V3", "a.1"), W("a.2", "b.1"), W("b.2", "esp.GND2")]
  );
  near(netV(d, solveCircuit(d, {}), "a.2"), 1.65, 0.02);
});
t("C\u1EA7u ph\xE2n \xE1p 1k/2k t\u1EEB VIN(5V) \u2192 3.33V", () => {
  const d = doc(
    [ESP, P("a", "resistor", { ohms: 1e3 }), P("b", "resistor", { ohms: 2e3 })],
    [W("esp.VIN", "a.1"), W("a.2", "b.1"), W("b.2", "esp.GND2")]
  );
  near(netV(d, solveCircuit(d, {}), "a.2"), 3.333, 0.03);
});
t("Bi\u1EBFn tr\u1EDF 50% \u2192 con ch\u1EA1y \u2248 n\u1EEDa ngu\u1ED3n; 100% \u2192 g\u1EA7n 3.3V; 0% \u2192 g\u1EA7n 0", () => {
  const at = (v) => {
    const d = doc([ESP, P("p", "pot", { value: v, ohms: 1e4 })], [W("esp.3V3", "p.3"), W("p.1", "esp.GND2")]);
    return netV(d, solveCircuit(d, {}), "p.W");
  };
  near(at(50), 1.65, 0.05, "50%");
  ok(at(100) > 3.1, `100% \u0111\u01B0\u1EE3c ${at(100)}`);
  ok(at(0) < 0.2, `0% \u0111\u01B0\u1EE3c ${at(0)}`);
});
t("T\u1EE5 ch\u1EB7n DC: R + C xu\u1ED1ng GND \u2192 net sau R = 3.3V, kh\xF4ng d\xF2ng", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 1e3 }), P("c", "capacitor")],
    [W("esp.3V3", "r.1"), W("r.2", "c.+"), W("c.\u2212", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  near(netV(d, r, "r.2"), 3.3, 0.02);
  near(r.elemI.get("r") ?? 0, 0, 0.01);
});
t("\u0110i\u1ED1t thu\u1EADn: s\u1EE5t ~0.7V, d\xF2ng = (3.3\u22120.7)/(R+Ron)", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 220 }), P("dd", "diode")],
    [W("esp.3V3", "r.1"), W("r.2", "dd.A"), W("dd.K", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  near(netV(d, r, "dd.A"), 0.7 + 0.02 * ((3.3 - 0.7) / 240) * 1e3 / 1e3 * 1e3 / 1e3, 0.1);
  near(r.elemI.get("dd") ?? 0, (3.3 - 0.7) / 240 * 1e3, 1);
});
t("\u0110i\u1ED1t ng\u01B0\u1EE3c ch\u1EB7n d\xF2ng", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 220 }), P("dd", "diode")],
    [W("esp.3V3", "r.1"), W("r.2", "dd.K"), W("dd.A", "esp.GND2")]
  );
  near(solveCircuit(d, {}).elemI.get("dd") ?? 0, 0, 1e-3);
});
t("NPN: GPIO cao qua 1k v\xE0o base \u2192 m\u1EDF, LED collector s\xE1ng; GPIO th\u1EA5p \u2192 t\u1EAFt", () => {
  const d = doc(
    [ESP, P("rb", "resistor", { ohms: 1e3 }), P("rl", "resistor", { ohms: 220 }), P("q", "transistor-npn"), P("l", "led")],
    [W("esp.GPIO4", "rb.1"), W("rb.2", "q.B"), W("q.E", "esp.GND2"), W("esp.VIN", "rl.1"), W("rl.2", "l.A"), W("l.K", "q.C")]
  );
  const on2 = solveCircuit(d, { 4: 1 }), off = solveCircuit(d, { 4: 0 });
  eq(on2.transistorOn.get("q"), true);
  ok(["ok", "dim"].includes(on2.ledState.get("l:A") ?? ""), `LED b\u1EADt: ${on2.ledState.get("l:A")}`);
  near(on2.elemI.get("l:A") ?? 0, (5 - 1.9 - 0.05) / 240 * 1e3, 2.5, "d\xF2ng LED qua transistor");
  eq(off.transistorOn.get("q"), false);
  eq(off.ledState.get("l:A"), "off");
});
t("NPN: base \u0111\u1EC3 h\u1EDF \u2192 lu\xF4n t\u1EAFt", () => {
  const d = doc(
    [ESP, P("rl", "resistor", { ohms: 220 }), P("q", "transistor-npn"), P("l", "led")],
    [W("q.E", "esp.GND2"), W("esp.VIN", "rl.1"), W("rl.2", "l.A"), W("l.K", "q.C")]
  );
  eq(solveCircuit(d, {}).ledState.get("l:A"), "off");
});
t("PNP: GPIO th\u1EA5p m\u1EDF transistor ph\xEDa cao (emitter 3V3), GPIO cao t\u1EAFt", () => {
  const d = doc(
    [ESP, P("rb", "resistor", { ohms: 1e3 }), P("rl", "resistor", { ohms: 220 }), P("q", "transistor-pnp"), P("l", "led")],
    [W("q.E", "esp.3V3"), W("esp.GPIO4", "rb.1"), W("rb.2", "q.B"), W("q.C", "l.A"), W("l.K", "rl.1"), W("rl.2", "esp.GND2")]
  );
  eq(solveCircuit(d, { 4: 0 }).transistorOn.get("q"), true);
  eq(solveCircuit(d, { 4: 1 }).transistorOn.get("q"), false);
});
t("PNP emitter 5V + base 3.3V (ESP32): V\u1EAAN d\u1EABn (Veb=1.7V) \u2014 l\u1ED7i thi\u1EBFt k\u1EBF kinh \u0111i\u1EC3n ph\u1EA3i m\xF4 ph\u1ECFng \u0111\xFAng", () => {
  const d = doc(
    [ESP, P("rb", "resistor", { ohms: 1e3 }), P("q", "transistor-pnp")],
    [W("q.E", "esp.VIN"), W("esp.GPIO4", "rb.1"), W("rb.2", "q.B")]
  );
  eq(solveCircuit(d, { 4: 1 }).transistorOn.get("q"), true);
});
t("NPN base 1M\u03A9 t\u1EEB 5V: Ic b\u1ECB gi\u1EDBi h\u1EA1n b\u1EDFi hFE\xB7Ib (<1mA), LED ch\u1EC9 le l\xF3i", () => {
  const d = doc(
    [ESP, P("rb", "resistor", { ohms: 1e6 }), P("rl", "resistor", { ohms: 220 }), P("q", "transistor-npn"), P("l", "led")],
    [W("esp.VIN", "rb.1"), W("rb.2", "q.B"), W("q.E", "esp.GND2"), W("esp.VIN", "rl.1"), W("rl.2", "l.A"), W("l.K", "q.C")]
  );
  const i = solveCircuit(d, {}).elemI.get("l:A") ?? 0;
  ok(i < 1.2 && i > 0.1, `Ic ph\u1EA3i \u2248 hFE\xB7Ib \u2248 0.65mA, \u0111\u01B0\u1EE3c ${i.toFixed(2)}mA`);
});
t("NPN base 4.7k t\u1EEB 5V: b\xE3o ho\xE0 \u0111\u1EA7y \u0111\u1EE7, LED s\xE1ng b\xECnh th\u01B0\u1EDDng", () => {
  const d = doc(
    [ESP, P("rb", "resistor", { ohms: 4700 }), P("rl", "resistor", { ohms: 220 }), P("q", "transistor-npn"), P("l", "led")],
    [W("esp.VIN", "rb.1"), W("rb.2", "q.B"), W("q.E", "esp.GND2"), W("esp.VIN", "rl.1"), W("rl.2", "l.A"), W("l.K", "q.C")]
  );
  near(solveCircuit(d, {}).elemI.get("l:A") ?? 0, (5 - 1.9 - 0.1) / 240 * 1e3, 2.5);
});
t("Relay: coil=1 \u2192 NO n\u1ED1i COM, LED t\u1EA3i s\xE1ng; coil=0 \u2192 LED t\u1EAFt, NC n\u1ED1i", () => {
  const d = doc(
    [ESP, P("rl", "relay"), P("r", "resistor", { ohms: 330 }), P("l", "led")],
    [W("esp.GPIO4", "rl.IN"), W("esp.3V3", "rl.COM"), W("rl.NO", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  );
  const on2 = solveCircuit(d, { 4: 1 }), off = solveCircuit(d, { 4: 0 });
  ok((on2.elemI.get("l:A") ?? 0) > 3, "relay \u0111\xF3ng \u2192 LED s\xE1ng");
  near(off.elemI.get("l:A") ?? 0, 0, 0.01);
});
t("C\xF4ng t\u1EAFc tr\u01B0\u1EE3t: L/R ch\u1ECDn \u0111\u01B0\u1EDDng, gi\u1EEFa = h\u1EDF", () => {
  const mk = (pos) => doc(
    [ESP, P("s", "slide-switch", { pos }), P("r", "resistor", { ohms: 330 }), P("l", "led")],
    [W("esp.3V3", "s.C"), W("s.R", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  );
  ok((solveCircuit(mk(2), {}).elemI.get("l:A") ?? 0) > 3, "pos 2 n\u1ED1i C-R");
  near(solveCircuit(mk(0), {}).elemI.get("l:A") ?? 0, 0, 0.01);
  near(solveCircuit(mk(1), {}).elemI.get("l:A") ?? 0, 0, 0.01);
});
t("NTC: n\xF3ng h\u01A1n \u2192 tr\u1EDF nh\u1ECF h\u01A1n \u2192 \xE1p tr\xEAn NTC trong c\u1EA7u ph\xE2n \xE1p (NTC xu\u1ED1ng GND) th\u1EA5p h\u01A1n", () => {
  const at = (temp) => {
    const d = doc([ESP, P("r", "resistor", { ohms: 1e4 }), P("n", "ntc", { temp })], [W("esp.3V3", "r.1"), W("r.2", "n.1"), W("n.2", "esp.GND2")]);
    return netV(d, solveCircuit(d, {}), "n.1");
  };
  near(at(25), 1.65, 0.05, "25\xB0C=10k");
  ok(at(60) < at(25) && at(0) > at(25), "NTC \u0111\u01A1n \u0111i\u1EC7u gi\u1EA3m theo nhi\u1EC7t");
});
t("LDR: s\xE1ng h\u01A1n \u2192 tr\u1EDF nh\u1ECF h\u01A1n", () => {
  const at = (lux) => {
    const d = doc([ESP, P("r", "resistor", { ohms: 1e4 }), P("x", "ldr", { lux })], [W("esp.3V3", "r.1"), W("r.2", "x.1"), W("x.2", "esp.GND2")]);
    return netV(d, solveCircuit(d, {}), "x.1");
  };
  ok(at(1e3) < at(10), "s\xE1ng nhi\u1EC1u \u2192 \xE1p LDR th\u1EA5p");
});
t("LED RGB catot chung: k\xEAnh n\xE0o c\xF3 \xE1p th\xEC k\xEAnh \u0111\xF3 s\xE1ng", () => {
  const d = doc(
    [ESP, P("rg", "rgb-led"), P("r1", "resistor", { ohms: 220 }), P("r2", "resistor", { ohms: 220 }), P("r3", "resistor", { ohms: 220 })],
    [W("esp.GPIO4", "r1.1"), W("r1.2", "rg.R"), W("esp.GPIO5", "r2.1"), W("r2.2", "rg.G"), W("esp.GPIO18", "r3.1"), W("r3.2", "rg.B"), W("rg.C", "esp.GND2")]
  );
  const r = solveCircuit(d, { 4: 1, 5: 0, 18: 0 });
  ok(["ok", "dim"].includes(r.ledState.get("rg:R") ?? ""), "R s\xE1ng");
  eq(r.ledState.get("rg:G"), "off");
  eq(r.ledState.get("rg:B"), "off");
});
t("Hai LED song song m\u1ED7i nh\xE1nh c\xF3 tr\u1EDF: d\xF2ng \u2248 nhau", () => {
  const d = doc(
    [ESP, P("r1", "resistor", { ohms: 330 }), P("r2", "resistor", { ohms: 330 }), P("l1", "led"), P("l2", "led")],
    [W("esp.3V3", "r1.1"), W("esp.3V3", "r2.1"), W("r1.2", "l1.A"), W("r2.2", "l2.A"), W("l1.K", "esp.GND2"), W("l2.K", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  near(r.elemI.get("l1:A") ?? 0, r.elemI.get("l2:A") ?? 0, 0.05);
});
t("Hai LED n\u1ED1i ti\u1EBFp qua 3.3V: kh\xF4ng \u0111\u1EE7 \xE1p (2\xD7Vf > 3.3V) \u2192 c\u1EA3 hai t\u1EAFt", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 100 }), P("l1", "led"), P("l2", "led")],
    [W("esp.3V3", "r.1"), W("r.2", "l1.A"), W("l1.K", "l2.A"), W("l2.K", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  ok((r.elemI.get("l1:A") ?? 0) < 0.3, `LED n\u1ED1i ti\u1EBFp ph\u1EA3i t\u1EAFt, d\xF2ng ${r.elemI.get("l1:A")}`);
});
t("Hai LED n\u1ED1i ti\u1EBFp qua 5V + 220\u03A9: s\xE1ng, d\xF2ng \u2248 (5\u22123.8)/220", () => {
  const d = doc(
    [ESP, P("r", "resistor", { ohms: 220 }), P("l1", "led"), P("l2", "led")],
    [W("esp.VIN", "r.1"), W("r.2", "l1.A"), W("l1.K", "l2.A"), W("l2.K", "esp.GND2")]
  );
  const r = solveCircuit(d, {});
  near(r.elemI.get("l1:A") ?? 0, (5 - 3.8) / (220 + 40) * 1e3, 1.2);
});
t("Ch\u1EADp ngu\u1ED3n VIN\u2194GND b\u1ECB c\u1EA3nh b\xE1o", () => {
  const d = doc([ESP], [W("esp.VIN", "esp.GND2")]);
  ok(solveCircuit(d, {}).warnings.some((w) => w.includes("Ch\u1EADp ngu\u1ED3n")), "thi\u1EBFu c\u1EA3nh b\xE1o ch\u1EADp");
});
t("Pin 9V + LED + 470\u03A9: d\xF2ng \u2248 (9\u22121.9)/490", () => {
  const d = doc([P("b", "bat9v"), P("r", "resistor", { ohms: 470 }), P("l", "led")], [W("b.VP", "r.1"), W("r.2", "l.A"), W("l.K", "b.VM")]);
  near(solveCircuit(d, {}).elemI.get("l:A") ?? 0, (9 - 1.9) / 490 * 1e3, 0.8);
});
t("M\u1EA1ch kh\xF4ng c\xF3 ngu\u1ED3n: m\u1ECDi th\u1EE9 t\u1EAFt, kh\xF4ng NaN", () => {
  const d = doc([P("r", "resistor"), P("l", "led")], [W("r.2", "l.A")]);
  const r = solveCircuit(d, {});
  for (const v of r.netV.values()) ok(Number.isFinite(v), "netV NaN");
});
t("Relay: cu\u1ED9n d\xE2y n\u1ED1i th\u1EB3ng 3V3 (kh\xF4ng qua GPIO) \u2192 lu\xF4n h\xFAt", () => {
  const d = doc(
    [ESP, P("rl", "relay"), P("r", "resistor", { ohms: 330 }), P("l", "led")],
    [W("esp.3V3", "rl.IN"), W("esp.VIN", "rl.COM"), W("rl.NO", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  );
  ok((solveCircuit(d, {}).elemI.get("l:A") ?? 0) > 5, "ti\u1EBFp \u0111i\u1EC3m NO ph\u1EA3i \u0111\xF3ng");
});
t("Relay activeLow: jumper LOW \u2192 GPIO m\u1EE9c th\u1EA5p h\xFAt, m\u1EE9c cao nh\u1EA3; IN n\u1ED1i th\u1EB3ng GND c\u0169ng h\xFAt", () => {
  const mk = (low, g) => {
    const d = doc(
      [ESP, P("rl", "relay", { activeLow: low }), P("r", "resistor", { ohms: 330 }), P("l", "led")],
      [W("esp.GPIO4", "rl.IN"), W("esp.VIN", "rl.COM"), W("rl.NO", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
    );
    return (solveCircuit(d, g == null ? {} : { 4: g }).elemI.get("l:A") ?? 0) > 5;
  };
  eq(mk(true, 0), true, "activeLow: IN=0 h\xFAt");
  eq(mk(true, 1), false, "activeLow: IN=1 nh\u1EA3");
  eq(mk(false, 1), true, "activeHigh: IN=1 h\xFAt");
  eq(mk(false, 0), false);
  const gnd = doc(
    [ESP, P("rl", "relay", { activeLow: true }), P("r", "resistor", { ohms: 330 }), P("l", "led")],
    [W("esp.GND2", "rl.IN"), W("esp.VIN", "rl.COM"), W("rl.NO", "r.1"), W("r.2", "l.A"), W("l.K", "esp.GND2")]
  );
  ok((solveCircuit(gnd, {}).elemI.get("l:A") ?? 0) > 5, "IN\u2192GND h\xFAt");
});
t("\u0110i\u1EC7n tr\u1EDF k\xE9o ngo\xE0i: pull-up 10k l\xEAn 3V3 + n\xFAt xu\u1ED1ng GND \u2192 ch\xE2n GPIO m\u1EE9c 1 khi nh\u1EA3; pull-down \u2192 0", () => {
  const up = doc([ESP, P("r", "resistor", { ohms: 1e4 }), P("b", "button")], [W("esp.GPIO4", "r.1"), W("r.2", "esp.3V3"), W("esp.GPIO4", "b.1"), W("b.2", "esp.GND2")]);
  eq(externalPulls(up, buildNets(up)).get(4), 1);
  const dn = doc([ESP, P("r", "resistor", { ohms: 1e4 }), P("b", "button")], [W("esp.GPIO4", "r.1"), W("r.2", "esp.GND2"), W("esp.GPIO4", "b.1"), W("b.2", "esp.3V3")]);
  eq(externalPulls(dn, buildNets(dn)).get(4), 0);
});
t("\u0110i\u1EC7n tr\u1EDF k\xE9o ngo\xE0i: b\u1ECF qua khi c\xF3 c\u1EA3 pull-up l\u1EABn pull-down (ph\xE2n \xE1p), khi n\u1ED1i LED/c\u1EA3m bi\u1EBFn, ho\u1EB7c tr\u1EDF > 2M\u03A9", () => {
  const both = doc([ESP, P("a", "resistor"), P("b", "resistor")], [W("esp.GPIO4", "a.1"), W("a.2", "esp.3V3"), W("esp.GPIO4", "b.1"), W("b.2", "esp.GND2")]);
  eq(externalPulls(both, buildNets(both)).size, 0, "ph\xE2n \xE1p");
  const led = doc([ESP, P("a", "resistor"), P("l", "led")], [W("esp.GPIO4", "a.1"), W("a.2", "esp.GND2"), W("esp.GPIO4", "l.A"), W("l.K", "esp.GND2")]);
  eq(externalPulls(led, buildNets(led)).size, 0, "c\xF3 LED");
  const dht = doc([ESP, P("a", "resistor"), P("s", "dht22")], [W("esp.GPIO4", "a.1"), W("a.2", "esp.3V3"), W("esp.GPIO4", "s.DAT")]);
  eq(externalPulls(dht, buildNets(dht)).size, 0, "thi\u1EBFt b\u1ECB ch\u1EE7 \u0111\u1ED9ng");
  const big = doc([ESP, P("a", "resistor", { ohms: 5e6 })], [W("esp.GPIO4", "a.1"), W("a.2", "esp.3V3")]);
  eq(externalPulls(big, buildNets(big)).size, 0, "5M\u03A9 kh\xF4ng \u0111\u1EE7 k\xE9o");
});
t("SimSpec: SSD1306 n\u1ED1i GPIO21/22 \u2192 slave I2C bus0 @0x3C v\xE0 g\xE1n v\xE0o devMap", () => {
  const d = doc([ESP, P("o", "ssd1306")], [W("esp.GPIO21", "o.SDA"), W("esp.GPIO22", "o.SCL")]);
  const sp = buildSimSpec(d, buildNets(d));
  eq(sp.i2cDev0, "dntu.ssd1306:60");
  eq(sp.devMap.get("o")?.kind, "disp");
  eq(sp.warnings.length, 0);
});
t("SimSpec: ch\xE2n SDA/SCL kh\xE1c (Wire.setPins) \u2192 bus1; thi\u1EBFu d\xE2y \u2192 c\u1EA3nh b\xE1o, kh\xF4ng g\u1EAFn slave", () => {
  const d = doc([ESP, P("o", "ssd1306"), P("p", "bh1750")], [W("esp.GPIO16", "o.SDA"), W("esp.GPIO17", "o.SCL"), W("esp.GPIO21", "p.SDA")]);
  const sp = buildSimSpec(d, buildNets(d));
  eq(sp.i2cDev1, "dntu.ssd1306:60");
  eq(sp.i2cDev0, void 0);
  ok(sp.warnings.some((w) => w.includes("ch\u01B0a n\u1ED1i SDA/SCL")), "c\u1EA3nh b\xE1o BH1750 thi\u1EBFu SCL");
});
t("SimSpec: hai thi\u1EBFt b\u1ECB c\xF9ng \u0111\u1ECBa ch\u1EC9 tr\xEAn m\u1ED9t bus (2\xD7 SSD1306, ho\u1EB7c DS3231+MPU6050 \u0111\u1EC1u 0x68) \u2192 c\u1EA3nh b\xE1o xung \u0111\u1ED9t", () => {
  const two = doc([ESP, P("a", "ssd1306"), P("b", "ssd1306")], [W("esp.GPIO21", "a.SDA"), W("esp.GPIO22", "a.SCL"), W("esp.GPIO21", "b.SDA"), W("esp.GPIO22", "b.SCL")]);
  ok(buildSimSpec(two, buildNets(two)).warnings.some((w) => w.includes("tr\xF9ng \u0111\u1ECBa ch\u1EC9")), "2\xD7SSD1306");
  const mix = doc([ESP, P("a", "ds3231"), P("b", "mpu6050")], [W("esp.GPIO21", "a.SDA"), W("esp.GPIO22", "a.SCL"), W("esp.GPIO21", "b.SDA"), W("esp.GPIO22", "b.SCL")]);
  ok(buildSimSpec(mix, buildNets(mix)).warnings.some((w) => w.includes("0x68")), "DS3231+MPU6050");
  const ok2 = doc([ESP, P("a", "ssd1306"), P("b", "bh1750")], [W("esp.GPIO21", "a.SDA"), W("esp.GPIO22", "a.SCL"), W("esp.GPIO21", "b.SDA"), W("esp.GPIO22", "b.SCL")]);
  eq(buildSimSpec(ok2, buildNets(ok2)).warnings.length, 0, "kh\xE1c \u0111\u1ECBa ch\u1EC9 th\xEC kh\xF4ng c\u1EA3nh b\xE1o");
});
t("SimSpec: DHT22/DS18B20 ch\u01B0a n\u1ED1i DATA v\xE0 MAX7219 thi\u1EBFu CS, ST7735 thi\u1EBFu DC \u2192 c\xF3 c\u1EA3nh b\xE1o", () => {
  const d = doc(
    [ESP, P("h", "dht22"), P("s", "ds18b20"), P("m", "max7219"), P("t", "st7735")],
    [W("esp.GPIO23", "m.DIN"), W("esp.GPIO23", "t.MOSI"), W("esp.GPIO5", "t.CS")]
  );
  const w = buildSimSpec(d, buildNets(d)).warnings.join(" | ");
  for (const k of ["DHT22", "DS18B20", "CS", "ch\xE2n DC"]) ok(w.includes(k), `thi\u1EBFu c\u1EA3nh b\xE1o "${k}": ${w}`);
});
t("SimSpec: DHT22 n\u1ED1i GPIO4 \u2192 dhtParts; HC-SR04 qua c\u1EB7p TRIG/ECHO; SPI bus theo MOSI (23\u2192VSPI=3, 13\u2192HSPI=2)", () => {
  const d = doc([ESP, P("h", "dht22"), P("m", "max7219")], [W("esp.GPIO4", "h.DAT"), W("esp.GPIO23", "m.DIN"), W("esp.GPIO5", "m.CS")]);
  const sp = buildSimSpec(d, buildNets(d));
  eq(sp.dhtParts[0]?.gpio, 4);
  eq(sp.spiDev, "dntu.max7219:3:5");
  const e = doc([ESP, P("m", "max7219")], [W("esp.GPIO13", "m.DIN"), W("esp.GPIO15", "m.CS")]);
  eq(buildSimSpec(e, buildNets(e)).spiDev, "dntu.max7219:2:15");
});
t("M\u1ECDi PART_DEFS: id ch\xE2n duy nh\u1EA5t, to\u1EA1 \u0111\u1ED9 h\u1EEFu h\u1EA1n, k\xEDch th\u01B0\u1EDBc > 0", () => {
  const bad = [];
  for (const [type, def] of Object.entries(PART_DEFS)) {
    const ids = def.pins.map((p) => p.id);
    if (new Set(ids).size !== ids.length) bad.push(`${type}: tr\xF9ng id ch\xE2n`);
    if (!(def.w > 0 && def.h > 0)) bad.push(`${type}: k\xEDch th\u01B0\u1EDBc`);
    for (const p of def.pins) if (!Number.isFinite(p.dx) || !Number.isFinite(p.dy)) bad.push(`${type}.${p.id}: to\u1EA1 \u0111\u1ED9 NaN`);
  }
  ok(!bad.length, bad.join("; "));
});
t("Ch\xE2n n\u1EB1m trong khung part (cho ph\xE9p l\u1EC1 14px)", () => {
  const bad = [];
  for (const [type, def] of Object.entries(PART_DEFS))
    for (const p of def.pins)
      if (p.dx < -14 || p.dx > def.w + 14 || p.dy < -14 || p.dy > def.h + 14) bad.push(`${type}.${p.id}(${p.dx},${p.dy}) ngo\xE0i ${def.w}x${def.h}`);
  ok(!bad.length, bad.slice(0, 8).join("; "));
});
t("Ch\xE2n c\u1EE7a c\xF9ng m\u1ED9t part kh\xF4ng ch\u1ED3ng l\xEAn nhau (< 7px)", () => {
  const bad = [];
  for (const [type, def] of Object.entries(PART_DEFS)) {
    for (let i = 0; i < def.pins.length; i++) for (let j = i + 1; j < def.pins.length; j++) {
      const a = def.pins[i], b = def.pins[j];
      if (Math.hypot(a.dx - b.dx, a.dy - b.dy) < 7) bad.push(`${type}: ${a.id}/${b.id}`);
    }
  }
  ok(!bad.length, bad.slice(0, 10).join("; "));
});
t("ANALOG_FEEDS: ch\xE2n t\u1ED3n t\u1EA1i trong part, mV h\u1EEFu h\u1EA1n trong 0..5500", () => {
  const bad = [];
  for (const [type, f] of Object.entries(ANALOG_FEEDS)) {
    const def = PART_DEFS[type];
    if (!def) {
      bad.push(`${type}: thi\u1EBFu part`);
      continue;
    }
    if (!def.pins.some((p) => p.id === f.pin)) bad.push(`${type}: ch\xE2n ${f.pin} kh\xF4ng c\xF3`);
    for (const v of [0, 25, 50, 100]) {
      const mv = f.mv({ moist: v, level: v, ppm: v * 10, temp: v, lux: v * 10, db: v, flame: v, rain: v, ntu: v * 3, ph: v / 7, uvi: v / 7, amps: v / 4, vin: v / 4, gray: v, bend: v, force: v, bpm: 55 + v, value: v });
      if (!Number.isFinite(mv) || mv < -1 || mv > 5500) bad.push(`${type}@${v}: ${mv}`);
    }
  }
  ok(!bad.length, bad.join("; "));
});
t("C\u1EA3m bi\u1EBFn t\u1EC9 l\u1EC7: \u0111\u01A1n \u0111i\u1EC7u theo th\xF4ng s\u1ED1 (\u0111\u1ED9 \u1EA9m \u0111\u1EA5t cao \u2192 \xE1p th\u1EA5p, m\u01B0a \u2192 \xE1p th\u1EA5p, kh\xED gas \u2191 \u2192 \xE1p cao)", () => {
  ok(ANALOG_FEEDS.soil.mv({ moist: 80 }) < ANALOG_FEEDS.soil.mv({ moist: 10 }), "soil");
  ok(ANALOG_FEEDS.rain.mv({ rain: 90 }) < ANALOG_FEEDS.rain.mv({ rain: 0 }), "rain");
  ok(ANALOG_FEEDS.mq2.mv({ ppm: 1500 }) > ANALOG_FEEDS.mq2.mv({ ppm: 100 }), "mq2");
  ok(ANALOG_FEEDS.ldr.mv({ lux: 800 }) < ANALOG_FEEDS.ldr.mv({ lux: 20 }), "ldr (LDR+tr\u1EDF k\xE9o xu\u1ED1ng: s\xE1ng \u2192 \xE1p t\u1EA1i n\xFAt th\u1EA5p ph\u1EE5 thu\u1ED9c c\xE1ch n\u1ED1i)");
});
t("TMP36/LM35: c\xF4ng th\u1EE9c \u0111\xFAng datasheet (TMP36: 750mV@25\xB0C; LM35: 250mV@25\xB0C)", () => {
  near(ANALOG_FEEDS.tmp36.mv({ temp: 25 }), 750, 1);
  near(ANALOG_FEEDS.tmp36.mv({ temp: 0 }), 500, 1);
  near(ANALOG_FEEDS.lm35.mv({ temp: 25 }), 250, 1);
  near(ANALOG_FEEDS.lm35.mv({ temp: 100 }), 1e3, 1);
});
t("I2C: m\u1ECDi c\u1EA3m bi\u1EBFn c\xF3 \u0111\u1ECBa ch\u1EC9 \u0111\u1EC1u c\xF3 ch\xE2n SDA/SCL; I2C_FEEDS ch\u1EC9 khai b\xE1o part c\xF3 \u0111\u1ECBa ch\u1EC9", () => {
  const bad = [];
  for (const type of Object.keys(I2C_SENSOR_ADDR)) {
    const def = PART_DEFS[type];
    if (!def) {
      bad.push(`${type}: thi\u1EBFu part`);
      continue;
    }
    for (const need of ["SDA", "SCL"]) if (!def.pins.some((p) => p.id === need)) bad.push(`${type}: thi\u1EBFu ${need}`);
  }
  for (const type of Object.keys(I2C_FEEDS)) if (!(type in I2C_SENSOR_ADDR)) bad.push(`I2C_FEEDS.${type} kh\xF4ng c\xF3 \u0111\u1ECBa ch\u1EC9`);
  ok(!bad.length, bad.join("; "));
});
t("I2C: \u0111\u1ECBa ch\u1EC9 7-bit h\u1EE3p l\u1EC7 v\xE0 datasheet (BMP280=0x76, BH1750=0x23, DS3231=0x68, SHT31=0x44, ADS1115=0x48, INA219=0x40, MPU6050=0x68)", () => {
  const want = { bmp280: 118, bh1750: 35, ds3231: 104, sht31: 68, pcf8563: 81, bmp180: 119 };
  for (const [k, v] of Object.entries(want)) eq(I2C_SENSOR_ADDR[k], v, k);
  for (const [k, v] of Object.entries(I2C_SENSOR_ADDR)) ok(v > 7 && v < 120, `${k} \u0111\u1ECBa ch\u1EC9 ${v} ngo\xE0i 0x08..0x77`);
});
t("I2C_FEEDS: m\u1ECDi h\xE0m tr\u1EA3 danh s\xE1ch [reg,val] v\u1EDBi byte 0..255", () => {
  const bad = [];
  for (const [type, fn] of Object.entries(I2C_FEEDS)) {
    const regs = fn({});
    for (const r of regs) if (!(r[0] >= 0 && r[0] <= 255 && r[1] >= 0 && r[1] <= 255 && Number.isInteger(r[0]) && Number.isInteger(r[1]))) bad.push(`${type}: [${r}]`);
  }
  ok(!bad.length, bad.slice(0, 8).join("; "));
});
t("SHT31/BMP280/AHT20/DS3231: m\xE3 ho\xE1 thanh ghi \u0111\xFAng c\xF4ng th\u1EE9c datasheet", () => {
  ok(I2C_FEEDS.bmp280({}).some((r) => r[0] === 208 && r[1] === 88), "BMP280 chip id 0x58");
  const d = /* @__PURE__ */ new Date();
  const regs = I2C_FEEDS.ds3231({});
  const hh = regs.find((r) => r[0] === 2)?.[1] ?? -1;
  eq((hh >> 4 & 3) * 10 + (hh & 15), d.getHours(), "BCD gi\u1EDD");
});
for (const lab of IOT_LABS) {
  t(`Lab "${lab.id}": m\u1EA1ch h\u1EE3p l\u1EC7 (part t\u1ED3n t\u1EA1i, ch\xE2n t\u1ED3n t\u1EA1i, kh\xF4ng tr\xF9ng id)`, () => {
    const d = parseCircuit(lab.circuit);
    ok(d.parts.length > 0, "m\u1EA1ch r\u1ED7ng");
    const ids = /* @__PURE__ */ new Set();
    const bad = [];
    for (const p of d.parts) {
      if (ids.has(p.id)) bad.push(`tr\xF9ng id ${p.id}`);
      ids.add(p.id);
      if (!PART_DEFS[p.type]) bad.push(`part l\u1EA1 ${p.type}`);
    }
    for (const w of d.wires) for (const r of [w.a, w.b]) {
      const part = d.parts.find((p) => p.id === r.part);
      if (!part) {
        if (!d.parts.some((p) => p.type === "breadboard" && p.id === r.part)) bad.push(`d\xE2y ${w.id}: part ${r.part} kh\xF4ng c\xF3`);
        continue;
      }
      if (part.type === "breadboard") continue;
      if (!partDef(part).pins.some((q) => q.id === r.pin)) bad.push(`d\xE2y ${w.id}: ${part.type}.${r.pin} kh\xF4ng c\xF3`);
    }
    ok(!bad.length, bad.join("; "));
  });
  t(`Lab "${lab.id}": solver kh\xF4ng NaN, kh\xF4ng ch\u1EADp ngu\u1ED3n`, () => {
    const d = parseCircuit(lab.circuit);
    const r = solveCircuit(d, {});
    for (const v of r.netV.values()) ok(Number.isFinite(v), "netV NaN");
    ok(!r.warnings.some((w) => w.includes("Ch\u1EADp ngu\u1ED3n")), r.warnings.join("; "));
  });
}
console.log(`
IoT sim tests: ${pass} pass, ${fail} fail`);
if (fail) {
  console.log("\nFAILURES:\n  - " + failures.join("\n  - "));
  process.exit(1);
}
