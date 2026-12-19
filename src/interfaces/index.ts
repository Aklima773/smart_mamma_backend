export interface IQuery {
	searchTerm?: string;
	page?: string;
	limit?: string;
    skip?:string;
	sortOrder?: string;
	sortBy?: string;

	//any other filter fields can be added here
	[key: string]: any;
}
