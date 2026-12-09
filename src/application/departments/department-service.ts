import type { OrganizationContext } from "../identity/organization-context.ts";
import { createDepartment, transitionDepartment, type Department, type DepartmentCommand, type DepartmentTransitionEvent, type NewDepartment } from "../../domain/department.ts";

export type DepartmentPermission = "department.create" | "department.read" | "department.manage";
export interface DepartmentAuthorizationPort {
  isAllowed(input: { readonly actorPrincipalId: string; readonly organizationId: string; readonly permission: DepartmentPermission; readonly resourceId?: string }): Promise<boolean>;
}
export interface DepartmentRepositoryPort {
  create(department: Department, actorPrincipalId: string): Promise<Department>;
  findById(organizationId: string, departmentId: string): Promise<Department | null>;
  list(organizationId: string): Promise<readonly Department[]>;
  update(department: Department, expectedVersion: number, actorPrincipalId: string): Promise<Department | null>;
}
export interface DepartmentIdGenerator { next(): string; }
export interface DepartmentClock { now(): string; }
export interface CreateDepartmentCommand {
  readonly id?: string;
  readonly name: string;
  readonly purpose: string;
  readonly parentDepartmentId?: string | null;
}
export type DepartmentServiceErrorCode =
  | "forbidden" | "not_found" | "invalid_input" | "conflict"
  | "parent_not_available" | "manager_not_available" | "has_active_work" | "version_conflict";
export type DepartmentServiceResult =
  | { readonly ok: true; readonly department: Department; readonly event?: DepartmentTransitionEvent }
  | { readonly ok: false; readonly code: DepartmentServiceErrorCode; readonly message: string };
export class DepartmentConflictError extends Error { constructor(){super("A department with this ID already exists in the organization.");this.name="DepartmentConflictError";} }
export class DepartmentParentNotAvailableError extends Error { constructor(){super("The parent department must be active in the same organization and cannot create a cycle.");this.name="DepartmentParentNotAvailableError";} }
export class DepartmentManagerNotAvailableError extends Error { constructor(){super("The department manager must be an active executive or manager assigned to this department.");this.name="DepartmentManagerNotAvailableError";} }
export class DepartmentHasActiveWorkError extends Error { constructor(){super("A department with active workforce profiles or active child departments cannot be archived.");this.name="DepartmentHasActiveWorkError";} }
export interface DepartmentServiceDependencies {
  readonly authorization: DepartmentAuthorizationPort;
  readonly repository: DepartmentRepositoryPort;
  readonly ids: DepartmentIdGenerator;
  readonly clock: DepartmentClock;
}
export class DepartmentService {
  private readonly dependencies: DepartmentServiceDependencies;
  constructor(dependencies: DepartmentServiceDependencies){this.dependencies=dependencies;}
  private async allowed(context:OrganizationContext,permission:DepartmentPermission,resourceId?:string):Promise<boolean>{
    return this.dependencies.authorization.isAllowed({actorPrincipalId:context.principalId,organizationId:context.organizationId,permission,...(resourceId?{resourceId}:{})});
  }
  async create(context:OrganizationContext,command:CreateDepartmentCommand):Promise<DepartmentServiceResult>{
    if(!command||typeof command!=="object")return{ok:false,code:"invalid_input",message:"A department command is required."};
    if(!(await this.allowed(context,"department.create")))return{ok:false,code:"forbidden",message:"The principal cannot create departments."};
    try{
      const input:NewDepartment={id:command.id??this.dependencies.ids.next(),organizationId:context.organizationId,name:command.name,purpose:command.purpose,parentDepartmentId:command.parentDepartmentId,createdAt:this.dependencies.clock.now()};
      const department=createDepartment(input);
      return{ok:true,department:await this.dependencies.repository.create(department,context.principalId)};
    }catch(error){
      if(error instanceof TypeError)return{ok:false,code:"invalid_input",message:error.message};
      if(error instanceof DepartmentConflictError)return{ok:false,code:"conflict",message:error.message};
      if(error instanceof DepartmentParentNotAvailableError)return{ok:false,code:"parent_not_available",message:error.message};
      throw error;
    }
  }
  async get(context:OrganizationContext,departmentId:string):Promise<DepartmentServiceResult>{
    if(typeof departmentId!=="string"||!departmentId.trim())return{ok:false,code:"invalid_input",message:"A department ID is required."};
    if(!(await this.allowed(context,"department.read",departmentId)))return{ok:false,code:"forbidden",message:"The principal cannot read this department."};
    const department=await this.dependencies.repository.findById(context.organizationId,departmentId);
    return department?{ok:true,department}:{ok:false,code:"not_found",message:"The department was not found."};
  }
  async list(context:OrganizationContext):Promise<DepartmentServiceResult|{readonly ok:true;readonly departments:readonly Department[]}>{
    if(!(await this.allowed(context,"department.read")))return{ok:false,code:"forbidden",message:"The principal cannot read the department directory."};
    return{ok:true,departments:await this.dependencies.repository.list(context.organizationId)};
  }
  async transition(context:OrganizationContext,departmentId:string,command:DepartmentCommand,expectedVersion:number):Promise<DepartmentServiceResult>{
    if(typeof departmentId!=="string"||!departmentId.trim()||!Number.isInteger(expectedVersion)||expectedVersion<0)return{ok:false,code:"invalid_input",message:"A department ID and non-negative expected version are required."};
    if(!(await this.allowed(context,"department.read",departmentId)))return{ok:false,code:"forbidden",message:"The principal cannot read this department."};
    const current=await this.dependencies.repository.findById(context.organizationId,departmentId);
    if(!current)return{ok:false,code:"not_found",message:"The department was not found."};
    if(!(await this.allowed(context,"department.manage",departmentId)))return{ok:false,code:"forbidden",message:"The principal cannot manage this department."};
    const result=transitionDepartment(current,command,{actorPrincipalId:context.principalId,expectedVersion,occurredAt:this.dependencies.clock.now()});
    if(!result.ok)return{ok:false,code:result.code==="version_conflict"?"version_conflict":"invalid_input",message:result.message};
    try{
      const saved=await this.dependencies.repository.update(result.department,expectedVersion,context.principalId);
      return saved?{ok:true,department:saved,event:result.event}:{ok:false,code:"version_conflict",message:"The department changed before this update could be saved."};
    }catch(error){
      if(error instanceof DepartmentParentNotAvailableError)return{ok:false,code:"parent_not_available",message:error.message};
      if(error instanceof DepartmentManagerNotAvailableError)return{ok:false,code:"manager_not_available",message:error.message};
      if(error instanceof DepartmentHasActiveWorkError)return{ok:false,code:"has_active_work",message:error.message};
      throw error;
    }
  }
}
