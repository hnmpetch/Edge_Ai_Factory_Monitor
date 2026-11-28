export type TelemetryMode = 'normal' | 'step-response' | 'anomaly';

export type MachineCategory = 'all' | 'motors' | 'pumps' | 'fans';

export type Language = 'en' | 'th';

export interface LocalizedText {
  en: string;
  th: string;
}

export interface MachineCapability {
  id: Exclude<MachineCategory, 'all'>;
  title: LocalizedText;
  subtitle: LocalizedText;
  sensors: LocalizedText[];
  description: LocalizedText;
  keyMetricLabel: LocalizedText;
  keyMetricValue: string;
  channelCount: number;
}

export interface SensorChannel {
  id: string;
  machineCategory: Exclude<MachineCategory, 'all'>;
  machineName: LocalizedText;
  sensorType: LocalizedText;
  interfaceBus: string;
  sampleRate: LocalizedText;
  nominalRange: string;
  unit: string;
  baseValue: number;
  stepDelta: number;
  anomalyValue: number;
  decimals: number;
}

export interface ArchitectureStage {
  id: string;
  stepNumber: string;
  shortTitle: LocalizedText;
  title: LocalizedText;
  summary: LocalizedText;
  signalRate: LocalizedText;
  hardwareOrProtocol: string;
  components: {
    name: LocalizedText;
    detail: LocalizedText;
    spec: string;
  }[];
  signalOutput: LocalizedText;
}

export interface ComparisonRow {
  capability: LocalizedText;
  traditionalText: LocalizedText;
  traditionalSupported: boolean;
  edgeAiText: LocalizedText;
  edgeAiSupported: boolean;
}

export interface RoadmapStep {
  step: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  deliverables: LocalizedText[];
}

export const TELEMETRY_MODES: {
  id: TelemetryMode;
  label: LocalizedText;
  shortLabel: LocalizedText;
  description: LocalizedText;
}[] = [
  {
    id: 'normal',
    label: { en: 'Normal (1,450 RPM)', th: 'ทำงานปกติ (1,450 RPM)' },
    shortLabel: { en: 'Normal (1,450 RPM)', th: 'ปกติ (1,450 RPM)' },
    description: {
      en: 'Steady-state closed-loop PID regulation at 1,450 RPM nominal load.',
      th: 'การควบคุม PID แบบวงปิดในสภาวะคงที่ที่ความเร็วรอบปกติ 1,450 RPM',
    },
  },
  {
    id: 'step-response',
    label: { en: 'Step-Response', th: 'การตอบสนองแบบขั้น (Step-Response)' },
    shortLabel: { en: 'Step-Response', th: 'Step-Response' },
    description: {
      en: 'Repeating closed-loop PID step-up and step-down overshoot and settling wave.',
      th: 'คลื่นการตอบสนองแบบขั้นของ PID วงปิด แสดงการพุ่งเกินและการลู่เข้าสู่สมดุล',
    },
  },
  {
    id: 'anomaly',
    label: { en: 'Anomaly Spike', th: 'ตรวจพบความผิดปกติ (Spike)' },
    shortLabel: { en: 'Anomaly Spike', th: 'ความผิดปกติ (Spike)' },
    description: {
      en: 'High-frequency vibration and current spike with Kalman residual divergence.',
      th: 'การสั่นสะเทือนและกระแสไฟพุ่งสูงความถี่สูง พร้อมค่าเบี่ยงเบน Kalman Residual',
    },
  },
];

export const MACHINE_CAPABILITIES: MachineCapability[] = [
  {
    id: 'motors',
    title: { en: 'Industrial Motors', th: 'มอเตอร์อุตสาหกรรม' },
    subtitle: { en: 'Vibration & Current Sensors', th: 'เซนเซอร์ตรวจจับการสั่นสะเทือนและกระแสไฟฟ้า' },
    sensors: [
      { en: 'Tri-axial Vibration', th: 'การสั่นสะเทือน 3 แกน' },
      { en: 'Armature Current Sense (CS)', th: 'กระแสอาร์เมเจอร์ (CS)' },
      { en: 'Quadrature Encoder', th: 'Quadrature Encoder' },
    ],
    description: {
      en: 'Monitors bearing wear, rotor imbalance, and winding overcurrent in real time using 500 Hz current sensing paired with encoder velocity feedback.',
      th: 'เฝ้าติดตามการสึกหรอของตลับลูกปืน ความไม่สมดุลของโรเตอร์ และกระแสขดลวดเกินแบบเรียลไทม์ ด้วยการสุ่มตัวอย่าง 500 Hz ร่วมกับสัญญาณป้อนกลับจาก Encoder',
    },
    keyMetricLabel: { en: 'Loop Bandwidth', th: 'ความถี่วงควบคุม' },
    keyMetricValue: '500 Hz PID',
    channelCount: 4,
  },
  {
    id: 'pumps',
    title: { en: 'Industrial Pumps', th: 'ปั๊มน้ำอุตสาหกรรม' },
    subtitle: { en: 'Temperature & Vibration Sensors', th: 'เซนเซอร์วัดอุณหภูมิและการสั่นสะเทือน' },
    sensors: [
      { en: 'Casing Temperature', th: 'อุณหภูมิตัวเรือนปั๊ม' },
      { en: 'Cavitation Vibration', th: 'แรงสั่นจากโพรงอากาศ' },
      { en: 'Shaft Speed', th: 'ความเร็วรอบเพลา' },
    ],
    description: {
      en: 'Detects cavitation onset, dry-run thermal rise, and impeller shaft misalignment before seal failure causes unplanned fluid line shutdowns.',
      th: 'ตรวจจับอาการเกิดโพรงอากาศ (Cavitation) ความร้อนสะสมจากการเดินเครื่องแห้ง และเพลาใบพัดเยื้องศูนย์ ก่อนที่ซีลจะเสียหายจนต้องหยุดสายการผลิต',
    },
    keyMetricLabel: { en: 'Thermal Guard', th: 'ช่วงวัดอุณหภูมิ' },
    keyMetricValue: '0–125 °C',
    channelCount: 3,
  },
  {
    id: 'fans',
    title: { en: 'Ventilation Fans', th: 'พัดลมระบายอากาศโรงงาน' },
    subtitle: { en: 'Current & Voltage Sensors', th: 'เซนเซอร์วัดกระแสไฟฟ้าและแรงดันไฟฟ้า' },
    sensors: [
      { en: 'Phase Current', th: 'กระแสเฟส' },
      { en: 'Driver VIN Voltage', th: 'แรงดันบัส VIN' },
      { en: 'Blade Harmonics', th: 'ฮาร์มอนิกใบพัด' },
    ],
    description: {
      en: 'Tracks airflow damper load shifts, belt slip, and supply rail sag through continuous current-voltage phase correlation and FFT harmonic inspection.',
      th: 'ติดตามการเปลี่ยนแปลงภาระลม สายพานลื่นไถล และแรงดันแหล่งจ่ายตก ผ่านการวิเคราะห์ความสัมพันธ์กระแส-แรงดันและสเปกตรัมความถี่ FFT อย่างต่อเนื่อง',
    },
    keyMetricLabel: { en: 'PWM Carrier', th: 'ความถี่ PWM' },
    keyMetricValue: '20 kHz',
    channelCount: 3,
  },
];

export const SENSOR_CHANNELS: SensorChannel[] = [
  {
    id: 'CH-M01',
    machineCategory: 'motors',
    machineName: { en: 'Industrial Motors', th: 'มอเตอร์อุตสาหกรรม' },
    sensorType: { en: 'Quadrature Encoder A/B', th: 'Quadrature Encoder A/B' },
    interfaceBus: 'ESP32 PCNT Hardware Counter',
    sampleRate: { en: '500 Hz', th: '500 Hz' },
    nominalRange: '1,400 – 1,500',
    unit: 'RPM',
    baseValue: 1450,
    stepDelta: 220,
    anomalyValue: 1184,
    decimals: 0,
  },
  {
    id: 'CH-M02',
    machineCategory: 'motors',
    machineName: { en: 'Industrial Motors', th: 'มอเตอร์อุตสาหกรรม' },
    sensorType: { en: 'Vibration Accelerometer (RMS)', th: 'ความเร่งการสั่นสะเทือน (RMS)' },
    interfaceBus: 'SPI / 16-bit',
    sampleRate: { en: '1,000 Hz', th: '1,000 Hz' },
    nominalRange: '0.40 – 1.80',
    unit: 'mm/s',
    baseValue: 0.92,
    stepDelta: 0.45,
    anomalyValue: 6.84,
    decimals: 2,
  },
  {
    id: 'CH-M03',
    machineCategory: 'motors',
    machineName: { en: 'Industrial Motors', th: 'มอเตอร์อุตสาหกรรม' },
    sensorType: { en: 'Motor Driver Current Sense (CS)', th: 'เซนเซอร์กระแสมอเตอร์ (CS)' },
    interfaceBus: 'ADC1 (12-bit)',
    sampleRate: { en: '500 Hz', th: '500 Hz' },
    nominalRange: '1.80 – 3.40',
    unit: 'A',
    baseValue: 2.45,
    stepDelta: 1.15,
    anomalyValue: 7.92,
    decimals: 2,
  },
  {
    id: 'CH-M04',
    machineCategory: 'motors',
    machineName: { en: 'Industrial Motors', th: 'มอเตอร์อุตสาหกรรม' },
    sensorType: { en: 'Zero-Index Hall Sensor', th: 'เซนเซอร์ฮอลล์อ้างอิงศูนย์ (Zero-Index)' },
    interfaceBus: 'GPIO Interrupt',
    sampleRate: { en: 'Event-Driven', th: 'ตามเหตุการณ์ (IRQ)' },
    nominalRange: '0.00 – 0.05',
    unit: 'deg drift',
    baseValue: 0.01,
    stepDelta: 0.02,
    anomalyValue: 0.38,
    decimals: 2,
  },
  {
    id: 'CH-P01',
    machineCategory: 'pumps',
    machineName: { en: 'Industrial Pumps', th: 'ปั๊มน้ำอุตสาหกรรม' },
    sensorType: { en: 'Bearing Housing Temperature', th: 'อุณหภูมิเสื้อลูกปืนปั๊ม' },
    interfaceBus: 'I2C / PT100 Bridge',
    sampleRate: { en: '10 Hz', th: '10 Hz' },
    nominalRange: '38.0 – 58.0',
    unit: '°C',
    baseValue: 46.4,
    stepDelta: 2.8,
    anomalyValue: 79.6,
    decimals: 1,
  },
  {
    id: 'CH-P02',
    machineCategory: 'pumps',
    machineName: { en: 'Industrial Pumps', th: 'ปั๊มน้ำอุตสาหกรรม' },
    sensorType: { en: 'Cavitation Vibration Spectrum', th: 'สเปกตรัมการสั่น Cavitation' },
    interfaceBus: 'ADC2 DMA',
    sampleRate: { en: '1,000 Hz', th: '1,000 Hz' },
    nominalRange: '0.50 – 2.10',
    unit: 'mm/s',
    baseValue: 1.14,
    stepDelta: 0.52,
    anomalyValue: 5.46,
    decimals: 2,
  },
  {
    id: 'CH-P03',
    machineCategory: 'pumps',
    machineName: { en: 'Industrial Pumps', th: 'ปั๊มน้ำอุตสาหกรรม' },
    sensorType: { en: 'Seal Thermal Differential', th: 'ผลต่างอุณหภูมิซีลเพลา' },
    interfaceBus: 'I2C Digital',
    sampleRate: { en: '10 Hz', th: '10 Hz' },
    nominalRange: '1.0 – 5.0',
    unit: 'Δ°C',
    baseValue: 2.3,
    stepDelta: 0.7,
    anomalyValue: 11.8,
    decimals: 1,
  },
  {
    id: 'CH-F01',
    machineCategory: 'fans',
    machineName: { en: 'Ventilation Fans', th: 'พัดลมระบายอากาศโรงงาน' },
    sensorType: { en: 'Stator Phase Current', th: 'กระแสขดลวดสเตเตอร์' },
    interfaceBus: 'ADC1 (12-bit)',
    sampleRate: { en: '500 Hz', th: '500 Hz' },
    nominalRange: '1.20 – 2.60',
    unit: 'A',
    baseValue: 1.85,
    stepDelta: 0.65,
    anomalyValue: 4.78,
    decimals: 2,
  },
  {
    id: 'CH-F02',
    machineCategory: 'fans',
    machineName: { en: 'Ventilation Fans', th: 'พัดลมระบายอากาศโรงงาน' },
    sensorType: { en: 'Driver VIN Bus Voltage', th: 'แรงดันไฟเลี้ยงไดรเวอร์ VIN' },
    interfaceBus: 'Resistor Divider ADC',
    sampleRate: { en: '500 Hz', th: '500 Hz' },
    nominalRange: '23.4 – 24.6',
    unit: 'V',
    baseValue: 24.1,
    stepDelta: -0.4,
    anomalyValue: 20.6,
    decimals: 1,
  },
  {
    id: 'CH-F03',
    machineCategory: 'fans',
    machineName: { en: 'Ventilation Fans', th: 'พัดลมระบายอากาศโรงงาน' },
    sensorType: { en: 'Blade Pass FFT Peak', th: 'ความถี่พีคใบพัด (FFT)' },
    interfaceBus: 'Host FFT Window',
    sampleRate: { en: '250 Hz', th: '250 Hz' },
    nominalRange: '18.0 – 26.0',
    unit: 'Hz',
    baseValue: 24.2,
    stepDelta: 3.4,
    anomalyValue: 64.5,
    decimals: 1,
  },
];

export const ARCHITECTURE_STAGES: ArchitectureStage[] = [
  {
    id: 'sensing',
    stepNumber: '01',
    shortTitle: { en: 'Sensing', th: 'ภาครับสัญญาณ (Sensing)' },
    title: { en: '01. Sensing Layer', th: '01. ชั้นการตรวจวัดสัญญาณ (Sensing Layer)' },
    summary: {
      en: 'High-resolution angular position, absolute zero-index homing, armature current, and power rail sensing captured directly at the machine shaft and driver.',
      th: 'ตรวจวัดตำแหน่งเชิงมุมความละเอียดสูง ตำแหน่งอ้างอิงศูนย์ กระแสอาร์เมเจอร์ และแรงดันไฟเลี้ยงโดยตรงจากเพลามอเตอร์และบอร์ดขับกำลัง',
    },
    signalRate: { en: 'Hardware PCNT + 12-bit ADC', th: 'PCNT ฮาร์ดแวร์ + 12-bit ADC' },
    hardwareOrProtocol: 'Quadrature A/B · Hall · CS · VIN',
    components: [
      {
        name: { en: 'Quadrature Encoder A/B', th: 'Quadrature Encoder A/B' },
        detail: {
          en: 'Dual-channel optical/magnetic pulse decoding via ESP32 hardware PCNT for direction-aware angular velocity.',
          th: 'ถอดรหัสพัลส์ 2 ช่องสัญญาณผ่านฮาร์ดแวร์ PCNT ของ ESP32 เพื่อคำนวณความเร็วรอบและทิศทางอย่างแม่นยำ',
        },
        spec: '4x edge decoding',
      },
      {
        name: { en: 'Zero-Index Hall Sensor', th: 'Zero-Index Hall Sensor' },
        detail: {
          en: 'Single-pulse-per-revolution magnetic reference used for shaft phase alignment and index reset.',
          th: 'เซนเซอร์แม่เหล็กอ้างอิง 1 พัลส์ต่อรอบสำหรับปรับตั้งมุมเฟสเพลาและรีเซ็ตตำแหน่งศูนย์',
        },
        spec: '1 pulse / rev',
      },
      {
        name: { en: 'Current Sense (CS)', th: 'เซนเซอร์กระแส (Current Sense)' },
        detail: {
          en: 'High-side analog current mirror output proportional to motor torque load and stall stress.',
          th: 'สัญญาณแอนะล็อกแปรผันตรงกับกระแสโหลดและแรงบิดมอเตอร์ เพื่อตรวจจับภาวะโหลดเกินหรือติดขัด',
        },
        spec: '0.13 V/A analog',
      },
      {
        name: { en: 'Driver VIN Sense', th: 'วงจรวัดแรงดัน Driver VIN' },
        detail: {
          en: 'Scaled supply rail voltage feedback enabling real-time bus sag compensation and under-voltage trip.',
          th: 'ป้อนกลับระดับแรงดันแหล่งจ่ายแบบเรียลไทม์ เพื่อชดเชยแรงดันตกและป้องกันไฟตกเข้าสู่ระบบ',
        },
        spec: '24 V nominal rail',
      },
    ],
    signalOutput: {
      en: 'Raw pulse counts, phase index IRQ, and synchronized CS/VIN ADC frames',
      th: 'ค่าพัลส์นับรอบ สัญญาณขัดจังหวะอ้างอิงเฟส และเฟรมข้อมูล ADC กระแส/แรงดันที่ซิงโครไนซ์เวลาแล้ว',
    },
  },
  {
    id: 'edge-control',
    stepNumber: '02',
    shortTitle: { en: 'Edge Control', th: 'ควบคุมที่ขอบเครือข่าย (Edge)' },
    title: { en: '02. Edge Control (ESP32 WROVER)', th: '02. หน่วยประมวลผลและควบคุม Edge (ESP32 WROVER)' },
    summary: {
      en: 'Deterministic 500 Hz FreeRTOS control loop executing incremental velocity PID and hardware-interlocked fault protection directly on the edge MCU.',
      th: 'วงรอบควบคุมเวลาจริง 500 Hz บน FreeRTOS ประมวลผล Incremental PID และ State Machine ความปลอดภัยโดยตรงบนไมโครคอนโทรลเลอร์',
    },
    signalRate: { en: '500 Hz Deterministic Tick (2 ms)', th: 'ลูปควบคุมคงที่ 500 Hz (2 ms)' },
    hardwareOrProtocol: 'ESP32 (WROVER) Dual-Core',
    components: [
      {
        name: { en: 'ESP32 (WROVER)', th: 'ไมโครคอนโทรลเลอร์ ESP32 (WROVER)' },
        detail: {
          en: 'Dual-core Xtensa LX6 microcontroller separating real-time ISR/PID execution from serial & telemetry framing.',
          th: 'ชิปประมวลผล 2 แกน แยกการทำงานระหว่างลูปควบคุมเวลาจริง ISR/PID กับการส่งแพ็กเก็ตข้อมูลทางซีเรียล',
        },
        spec: '240 MHz / 8 MB PSRAM',
      },
      {
        name: { en: 'Deterministic 500 Hz Control Tick', th: 'สัญญาณนาฬิกาควบคุม 500 Hz' },
        detail: {
          en: 'Hardware timer-triggered 2.0 ms control cycle guaranteeing jitter-free velocity sampling and actuation.',
          th: 'ไทเมอร์ฮาร์ดแวร์ทุก 2.0 มิลลิวินาที ช่วยให้การสุ่มวัดความเร็วและสั่งการปราศจากความคลาดเคลื่อนเวลา',
        },
        spec: 'Δt = 2.00 ms fixed',
      },
      {
        name: { en: 'Incremental PID Controller', th: 'ตัวควบคุม Incremental PID' },
        detail: {
          en: 'Anti-windup velocity-form PID algorithm producing smooth duty increments during setpoint step changes.',
          th: 'อัลกอริทึม PID แบบเพิ่มค่าพร้อมระบบป้องกัน Anti-windup เพื่อการเปลี่ยนรอบหมุนที่นุ่มนวลและแม่นยำ',
        },
        spec: 'Δu(k) anti-windup',
      },
      {
        name: { en: 'Safety State Machine', th: 'ระบบจัดการสถานะความปลอดภัย (Safety FSM)' },
        detail: {
          en: 'Monitors overcurrent, encoder stall, and rail brownout to enforce immediate safe-coast or active brake states.',
          th: 'ตรวจสอบกระแสเกิน เพลาหยุดหมุน หรือแรงดันตก เพื่อตัดเข้าสู่โหมดหยุดนิรภัยทันทีเมื่อเกิดเหตุฉุกเฉิน',
        },
        spec: 'IDLE / RUN / FAULT',
      },
    ],
    signalOutput: {
      en: 'Clamped signed duty command u(k) and binary/JSON telemetry packets',
      th: 'คำสั่ง Duty Cycle ที่จำกัดขอบเขต u(k) และแพ็กเก็ตข้อมูล Telemetry ความถี่สูง',
    },
  },
  {
    id: 'actuation',
    stepNumber: '03',
    shortTitle: { en: 'Actuation', th: 'ภาคขับกำลัง (Actuation)' },
    title: { en: '03. Power Actuation Stage', th: '03. ภาคขับเคลื่อนกำลังมอเตอร์ (Power Actuation)' },
    summary: {
      en: 'Ultrasonic 20 kHz PWM modulation driving a high-current H-bridge power stage with calibrated deadband compensation across zero-crossings.',
      th: 'การมอดูเลตสัญญาณ PWM ความถี่เหนือเสียง 20 kHz ขับวงจร H-Bridge กำลังสูง พร้อมตารางชดเชยช่วง Deadband ทั้งเดินหน้าและถอยหลัง',
    },
    signalRate: { en: '20 kHz / 11-bit LEDC PWM', th: 'PWM 20 kHz ความละเอียด 11-bit' },
    hardwareOrProtocol: 'VNH2SP30 Full-Bridge Driver',
    components: [
      {
        name: { en: '20 kHz 11-Bit PWM', th: 'สัญญาณ 20 kHz 11-Bit PWM' },
        detail: {
          en: 'Ultrasonic switching frequency eliminates audible motor whine while preserving 2,048 discrete duty steps.',
          th: 'ความถี่สวิตชิ่ง 20 kHz ช่วยลดเสียงรบกวนในย่านการได้ยิน พร้อมความละเอียดการปรับกำลัง 2,048 ระดับ',
        },
        spec: '0 – 2,047 counts',
      },
      {
        name: { en: 'VNH2SP30 Motor Driver', th: 'บอร์ดขับมอเตอร์ VNH2SP30' },
        detail: {
          en: 'Automotive-grade monolithic H-bridge power driver with integrated thermal shutdown and current sense.',
          th: 'ไอซีขับมอเตอร์ H-Bridge เกรดยานยนต์ รองรับกระแสสูง พร้อมวงจรตัดเมื่อร้อนเกินและขาอ่านกระแสในตัว',
        },
        spec: 'Up to 30 A peak',
      },
      {
        name: { en: 'Forward/Reverse Deadband Compensation', th: 'การชดเชย Deadband เดินหน้า/ถอยหลัง' },
        detail: {
          en: 'Feedforward offset table eliminates static friction dead-zone lag when reversing or starting from rest.',
          th: 'ชดเชยแรงเสียดทานสถิตช่วงเริ่มต้นหมุนและกลับทิศทาง เพื่อลดความหน่วงบริเวณจุดศูนย์',
        },
        spec: 'Bidirectional LUT',
      },
    ],
    signalOutput: {
      en: 'Regulated bidirectional DC armature drive current and torque output',
      th: 'กระแสขับขดลวด DC สองทิศทางที่เสถียรและแรงบิดตามคำสั่งควบคุม',
    },
  },
  {
    id: 'host-ai',
    stepNumber: '04',
    shortTitle: { en: 'Host & AI', th: 'โฮสต์และวิเคราะห์ AI' },
    title: { en: '04. Host Transport & AI State Estimation', th: '04. การเชื่อมต่อโฮสต์และการประมาณค่าด้วย AI' },
    summary: {
      en: 'Browser and desktop telemetry ingestion over WebSerial and Bearer-authenticated SSE streams feeding a Kalman Observer and FFT spectral estimator.',
      th: 'รับข้อมูลบนเบราว์เซอร์และเซิร์ฟเวอร์ผ่าน WebSerial API และ HTTP SSE (Bearer) เพื่อส่งเข้าสู่โมเดล Kalman Observer และตัวประมาณค่าสเปกตรัม FFT',
    },
    signalRate: { en: 'Live Stream + Real-Time Inference', th: 'สตรีมข้อมูลสด + วิเคราะห์ผลทันที' },
    hardwareOrProtocol: 'WebSerial · HTTP Bearer + SSE',
    components: [
      {
        name: { en: 'WebSerial API', th: 'WebSerial API บนเบราว์เซอร์' },
        detail: {
          en: 'Zero-install browser serial bridge allowing direct 921,600 baud USB-UART connection to the ESP32 node.',
          th: 'เชื่อมต่อพอร์ต USB-UART ความเร็ว 921,600 baud กับบอร์ด ESP32 ได้โดยตรงผ่านเบราว์เซอร์โดยไม่ต้องติดตั้งไดรเวอร์เพิ่ม',
        },
        spec: 'Chrome / Edge Native',
      },
      {
        name: { en: 'Desktop HTTP API (Bearer + SSE)', th: 'Desktop HTTP API (Bearer + SSE)' },
        detail: {
          en: 'Local gateway service exposing Bearer-token authenticated REST commands and Server-Sent Events telemetry.',
          th: 'บริการเกตเวย์ยืนยันตัวตนด้วย Bearer Token สำหรับส่งคำสั่งควบคุมและสตรีมข้อมูลแบบ Server-Sent Events (SSE)',
        },
        spec: 'HTTP/1.1 SSE Stream',
      },
      {
        name: { en: 'Kalman Observer Motor Model', th: 'โมเดล Kalman Observer' },
        detail: {
          en: 'State-space observer predicting angular velocity and load torque; innovation residuals flag early mechanical anomalies.',
          th: 'แบบจำลองปริภูมิสถานะสำหรับทำนายความเร็วรอบและแรงบิด ค่าผลต่าง Residual ใช้แจ้งเตือนความผิดปกติทางกลล่วงหน้า',
        },
        spec: 'x̂(k|k) residual Δω',
      },
      {
        name: { en: 'Step-Response FFT Estimator', th: 'ตัวประมาณค่า Step-Response FFT' },
        detail: {
          en: 'Automated frequency-domain identification extracting natural frequency ωn, damping ratio ζ, and resonant spikes.',
          th: 'วิเคราะห์โดเมนความถี่อัตโนมัติ เพื่อหาค่าความถี่ธรรมชาติ ωn อัตราหน่วง ζ และพีกการสั่นพ้องที่ผิดปกติ',
        },
        spec: 'Radix-2 FFT + Bode',
      },
    ],
    signalOutput: {
      en: 'Predicted RPM state, residual anomaly score, and predictive maintenance alerts',
      th: 'ค่าคาดการณ์ความเร็วรอบ RPM ดัชนีความผิดปกติ Residual และการแจ้งเตือนซ่อมบำรุงเชิงพยากรณ์',
    },
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    capability: { en: 'Real-time Monitoring', th: 'การเฝ้าติดตามแบบเรียลไทม์' },
    traditionalText: {
      en: 'Periodic manual clipboard checks (weekly/monthly)',
      th: 'เดินจดบันทึกด้วยคนตามรอบเวลา (รายสัปดาห์/รายเดือน)',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Continuous 500 Hz ESP32 edge sampling & live stream',
      th: 'สุ่มวัดต่อเนื่องที่ Edge 500 Hz พร้อมสตรีมข้อมูลสดตลอด 24 ชม.',
    },
    edgeAiSupported: true,
  },
  {
    capability: { en: 'Web / Mobile Dashboard', th: 'แดชบอร์ดบนเว็บและมือถือ' },
    traditionalText: {
      en: 'Paper logs or isolated local spreadsheets',
      th: 'แฟ้มเอกสารกระดาษหรือไฟล์ตารางแยกส่วนที่ดูย้อนหลังยาก',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Responsive Sakai web console via WebSerial & HTTP SSE',
      th: 'หน้าจอเว็บคอนโซลรองรับทุกอุปกรณ์ผ่าน WebSerial และ HTTP SSE',
    },
    edgeAiSupported: true,
  },
  {
    capability: { en: 'AI Predictive Analytics', th: 'การวิเคราะห์พยากรณ์ด้วย AI' },
    traditionalText: {
      en: 'Reactive run-to-failure or fixed calendar swaps',
      th: 'รอให้เสียก่อนซ่อม หรือเปลี่ยนอะไหล่ตามปฏิทินโดยไม่ทราบสภาพจริง',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Kalman Observer motor model + Step-response FFT estimator',
      th: 'วิเคราะห์ด้วยโมเดล Kalman Observer ร่วมกับสเปกตรัม FFT',
    },
    edgeAiSupported: true,
  },
  {
    capability: { en: 'Early Anomaly Alerts', th: 'การแจ้งเตือนความผิดปกติล่วงหน้า' },
    traditionalText: {
      en: 'Detected only after audible noise or motor trip',
      th: 'ตรวจพบก็ต่อเมื่อเครื่องมีเสียงดังผิดปกติหรือทริปหยุดทำงานแล้ว',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Residual divergence triggers immediate threshold warnings',
      th: 'ตรวจจับค่าเบี่ยงเบน Residual และแจ้งเตือนทันทีตั้งแต่ระยะเริ่มต้น',
    },
    edgeAiSupported: true,
  },
  {
    capability: { en: 'Remote Machine Control', th: 'การควบคุมเครื่องจักรระยะไกล' },
    traditionalText: {
      en: 'Physical walk-up to panel switches required',
      th: 'ต้องเดินไปกดสวิตช์ที่หน้าตู้ควบคุมเครื่องจักรโดยตรง',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Authenticated Bearer API setpoint & safety-state commands',
      th: 'สั่งปรับค่า Setpoint และสถานะนิรภัยผ่าน API ที่ยืนยันตัวตนด้วย Bearer Token',
    },
    edgeAiSupported: true,
  },
  {
    capability: { en: 'Unplanned Downtime Reduction', th: 'การลดเวลาหยุดเครื่องฉุกเฉิน' },
    traditionalText: {
      en: 'High line-stop risk during peak shift runs',
      th: 'ความเสี่ยงสูงที่สายการผลิตจะหยุดชะงักกะทันหันระหว่างกะทำงาน',
    },
    traditionalSupported: false,
    edgeAiText: {
      en: 'Scheduled interventions during planned maintenance windows',
      th: 'วางแผนเข้าซ่อมบำรุงได้ล่วงหน้าในช่วงหยุดเครื่องตามตาราง',
    },
    edgeAiSupported: true,
  },
];

export const ROADMAP_STEPS: RoadmapStep[] = [
  {
    step: '01',
    title: { en: 'Multi-Sensor Expansion', th: 'ขยายผลเซนเซอร์หลายชนิด' },
    subtitle: { en: 'Acoustic, Temp, Current & Voltage', th: 'เสียง อุณหภูมิ กระแส และแรงดัน' },
    description: {
      en: 'Expand edge sensor fusion beyond encoder and current sense to include ultrasonic acoustic emission, RTD temperature probes, and 3-phase voltage transducers.',
      th: 'ขยายการรวมสัญญาณเซนเซอร์ที่ Edge เพิ่มเติมจาก Encoder และกระแส เป็นไมโครโฟนอัลตราโซนิก หัววัดอุณหภูมิ RTD และทรานสดิวเซอร์แรงดัน 3 เฟส',
    },
    deliverables: [
      { en: 'MEMS Acoustic Array', th: 'อาร์เรย์เสียง MEMS' },
      { en: 'Isolated 3-Phase Sense', th: 'วัดแรงดัน 3 เฟสแบบแยกกราวด์' },
      { en: 'Modular Sensor Bus', th: 'บัสเซนเซอร์แบบโมดูลาร์' },
    ],
  },
  {
    step: '02',
    title: { en: 'AI Remaining Useful Life (RUL)', th: 'AI พยากรณ์อายุการใช้งานที่เหลือ (RUL)' },
    subtitle: { en: 'Degradation Forecasting', th: 'แบบจำลองแนวโน้มการเสื่อมสภาพ' },
    description: {
      en: 'Train lightweight temporal models on Kalman residual drift and FFT harmonic growth to estimate remaining operating hours before bearing or brush wear.',
      th: 'ฝึกสอนโมเดลอนุกรมเวลาจากแนวโน้ม Kalman Residual และฮาร์มอนิก FFT เพื่อประมาณจำนวนชั่วโมงใช้งานที่เหลือก่อนตลับลูกปืนหรือแปรงถ่านเสื่อมสภาพ',
    },
    deliverables: [
      { en: 'RUL Confidence Band', th: 'ช่วงความเชื่อมั่น RUL' },
      { en: 'Wear Trajectory Curve', th: 'กราฟเส้นโค้งการสึกหรอ' },
      { en: 'Edge Quantization', th: 'บีบอัดโมเดลลงบอร์ด Edge' },
    ],
  },
  {
    step: '03',
    title: { en: 'Cloud Big Data Analytics', th: 'วิเคราะห์ข้อมูลขนาดใหญ่บนคลาวด์' },
    subtitle: { en: 'Fleet-Wide Correlation', th: 'เชื่อมโยงข้อมูลเครื่องจักรทั้งโรงงาน' },
    description: {
      en: 'Aggregate multi-machine telemetry across production lines for cross-asset benchmarking, historical fault replay, and energy efficiency optimization.',
      th: 'รวบรวมข้อมูล Telemetry จากเครื่องจักรหลายสายการผลิตเพื่อเปรียบเทียบประสิทธิภาพ ย้อนดูเหตุการณ์ขัดข้อง และลดการใช้พลังงานไฟฟ้า',
    },
    deliverables: [
      { en: 'Time-Series Warehouse', th: 'คลังข้อมูลอนุกรมเวลา' },
      { en: 'Cross-Line Benchmarks', th: 'เปรียบเทียบข้ามสายการผลิต' },
      { en: 'Shift Energy Audit', th: 'สรุปการใช้พลังงานรายกะ' },
    ],
  },
  {
    step: '04',
    title: { en: 'Mobile App & Automated Alerts', th: 'แอปมือถือและแจ้งเตือนอัตโนมัติ' },
    subtitle: { en: 'LINE & Email Escalation', th: 'ส่งแจ้งเตือนผ่าน LINE และอีเมล' },
    description: {
      en: 'Deliver instant mobile push diagnostics, LINE Notify shift alerts, and automated Email maintenance tickets with attached FFT snapshots.',
      th: 'ส่งข้อมูลวินิจฉัยเข้าแอปพลิเคชันมือถือ แจ้งเตือนกะทำงานผ่าน LINE และสร้างใบแจ้งซ่อมอัตโนมัติทางอีเมลพร้อมภาพสเปกตรัม FFT',
    },
    deliverables: [
      { en: 'LINE Messaging Webhook', th: 'เชื่อมต่อ LINE Webhook' },
      { en: 'SMTP Escalation Rules', th: 'กฎส่งต่ออีเมลอัตโนมัติ' },
      { en: 'Mobile Companion UI', th: 'หน้าจอแอปบนสมาร์ตโฟน' },
    ],
  },
];
