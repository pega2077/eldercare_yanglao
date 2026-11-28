import type { ComponentType } from 'react'
import { Analysis } from './ae/Analysis'
import { Events } from './ae/Events'
import { Types } from './ae/Types'
import { Board } from './bed/Board'
import { Buildings } from './bed/Buildings'
import { Rooms } from './bed/Rooms'
import { Admission } from './chk/Admission'
import { Queue } from './chk/Queue'
import { Reservations } from './chk/Reservations'
import { Scales } from './chk/Scales'
import { Handovers } from './care/Handovers'
import { Leaves } from './care/Leaves'
import { Plans } from './care/Plans'
import { Schedules } from './care/Schedules'
import { Shifts } from './care/Shifts'
import { Tasks } from './care/Tasks'
import { Deliveries } from './diet/Deliveries'
import { Dishes } from './diet/Dishes'
import { Menus } from './diet/Menus'
import { ElderDetail } from './eld/ElderDetail'
import { Elders } from './eld/Elders'
import { ExamItems } from './eld/ExamItems'
import { Bills } from './fee/Bills'
import { Deposits } from './fee/Deposits'
import { Items } from './fee/Items'
import { Settlement } from './fee/Settlement'
import { Departments } from './hr/Departments'
import { Employees } from './hr/Employees'
import { Positions } from './hr/Positions'
import { Drugs } from './med/Drugs'
import { Orders } from './med/Orders'
import { OwnDrugs } from './med/OwnDrugs'
import { Stocks } from './med/Stocks'
import { Institutions } from './org/Institutions'
import { Appointments } from './rcp/Appointments'
import { Consultations } from './rcp/Consultations'
import { Visits } from './rcp/Visits'
import { Reports } from './rpt/Reports'
import { Attachments } from './sys/Attachments'
import { Dicts } from './sys/Dicts'
import { Logs } from './sys/Logs'
import { Roles } from './sys/Roles'
import { Users } from './sys/Users'

export const pages: Record<string, ComponentType> = {
  '/org/institutions': Institutions,
  '/sys/users': Users,
  '/sys/roles': Roles,
  '/sys/logs': Logs,
  '/sys/attachments': Attachments,
  '/sys/dicts': Dicts,
  '/hr/departments': Departments,
  '/hr/positions': Positions,
  '/hr/employees': Employees,
  '/bed/buildings': Buildings,
  '/bed/rooms': Rooms,
  '/bed/board': Board,
  '/eld/elders': Elders,
  '/eld/elders/:id': ElderDetail,
  '/eld/exam-items': ExamItems,
  '/rcp/consultations': Consultations,
  '/rcp/visits': Visits,
  '/rcp/appointments': Appointments,
  '/chk/reservations': Reservations,
  '/chk/scales': Scales,
  '/chk/queue': Queue,
  '/chk/admission': Admission,
  '/fee/items': Items,
  '/care/shifts': Shifts,
  '/care/schedules': Schedules,
  '/care/plans': Plans,
  '/care/tasks': Tasks,
  '/care/leaves': Leaves,
  '/care/handovers': Handovers,
  '/med/drugs': Drugs,
  '/med/stocks': Stocks,
  '/med/own-drugs': OwnDrugs,
  '/med/orders': Orders,
  '/fee/deposits': Deposits,
  '/fee/bills': Bills,
  '/fee/settlement': Settlement,
  '/diet/dishes': Dishes,
  '/diet/menus': Menus,
  '/diet/deliveries': Deliveries,
  '/ae/types': Types,
  '/ae/events': Events,
  '/ae/analysis': Analysis,
  '/rpt/reports': Reports,
}
