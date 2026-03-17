export interface ApiResponse<T = unknown> {
    data: T;
    meta?: {
        total?: number;
        page?: number;
        limit?: number;
        totalPages?: number;
    };
    timestamp: string;
}
export interface ApiError {
    statusCode: number;
    message: string | string[];
    error: string;
    timestamp: string;
    path: string;
}
export interface PaginationQuery {
    page?: number;
    limit?: number;
}
export interface DateRangeQuery {
    startDate: string;
    endDate: string;
}
