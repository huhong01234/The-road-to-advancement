import { jsonSchema } from "ai"

export const weatherTool = {
    description: '查询指定城市的天气信息',
    inputSchema: jsonSchema({
        type: 'object',
        properties: {
            city: {
                type: 'string',
                description: '要查询的城市的名称',
            }

        },
        required: ['city'],
        additionalProperties: false,
    }),
    execute: async ({ city }: { city: string }) => { 
        //假数据
        const mockWeather :Record<string,string> = {
            '北京':'晴 ，15-25℃，风 3级',
            '上海':'晴 ，15-25℃，风 5级',
            '广州':'晴 ，15-25℃，风 4级',
            '深圳':'晴 ，15-25℃，风 15级',
            '成都':'晴 ，15-25℃，风 3级',
            '西安':'晴 ，15-25℃，风 3级',
            '重庆':'晴 ，15-25℃，风 3级',
            '武汉':'晴 ，15-25℃，风 3级',
            '南昌':'晴 ，15-25℃，风 3级',
        }
        return mockWeather[city] || '未找到该城市的天气信息'
    }
}