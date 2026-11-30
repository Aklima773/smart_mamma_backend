import { ReactionType } from "../../../prisma/src/generated/prisma/enums";


export interface ReactionPayload {
  type: ReactionType;
}
