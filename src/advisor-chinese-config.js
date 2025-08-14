/**
 * Chinese language configuration for Advisor V2
 */

module.exports = {
    currency: {
        symbol: '¥',
        code: 'CNY',
        locale: 'zh-CN'
    },
    
    steps: {
        intro: {
            title: "让我们构建您的每周可支配预算",
            action: "开始"
        },
        
        primaryFocus: {
            title: "现在什么最重要？",
            options: {
                emergency: "建立应急基金",
                debt: "还清高息债务",
                squeeze: "解决月末资金紧张",
                goal: "为特定目标储蓄"
            }
        },
        
        payCadence: {
            title: "您多久收到一次工资？",
            options: {
                weekly: "每周",
                biweekly: "每两周",
                semimonthly: "每月两次",
                monthly: "每月"
            },
            note: "我们会从保守估计开始，几个周期后调整"
        },
        
        income: {
            title: "您的税后收入是多少？",
            subtitle: "每次工资，税后",
            estimateButton: "我不确定——帮我估算",
            conservative: "基于波动收入的保守估计",
            based90Days: "基于过去90天平均"
        },
        
        fixedBills: {
            title: "确认您的固定账单",
            detected: "检测到周期性",
            estimated: "估算",
            rent: "房租",
            utilities: "水电费",
            phone: "手机费",
            internet: "网费",
            insurance: "保险",
            considerPausing: "考虑暂停一些订阅？"
        },
        
        essentials: {
            title: "您的必要支出",
            groceries: "食品杂货",
            transport: "交通",
            baseline90: "90天基准",
            adjusted: "已调整",
            realistic: "为您的便利偏好保持实际"
        },
        
        debts: {
            title: "债务支付",
            noDebts: "未检测到债务。做得好！",
            minPayment: "最低还款额：",
            highAPR: "高利率",
            extraToDebt: "我们会将额外资金用于高息债务"
        },
        
        irregulars: {
            title: "需要计划的不定期支出",
            subtitle: "我们会每月预留",
            travel: "旅行",
            gifts: "礼物和节日",
            medical: "医疗健康",
            car: "汽车维护",
            home: "家居维修",
            clothing: "服装购物",
            skip: "跳过此项"
        },
        
        savings: {
            title: "每月储蓄目标",
            subtitle: "先支付自己",
            minimum: "最低",
            recommended: "建议",
            aggressive: "积极",
            topGoal: "首要储蓄目标（可选）",
            emergencyFund: "应急基金",
            vacation: "度假",
            bigPurchase: "大额购买",
            investment: "投资",
            splitNote: "在应急基金和债务还款之间分配"
        },
        
        guardrails: {
            title: "您的消费护栏",
            subtitle: "温和提醒，而非阻止",
            strictness: "严格程度",
            flexible: "灵活",
            balanced: "平衡",
            strict: "严格",
            temptation: "在风险时段启用温和提醒？",
            speedBumps: "在这些类别购买前添加暂停？",
            friction: "这些增加摩擦，而非障碍"
        },
        
        allocation: {
            title: "您的每周可支配金额",
            income: "收入",
            savings: "储蓄",
            essentials: "必需品",
            sinking: "预留",
            debt: "债务",
            weekly: "每周可支配",
            dining: "餐饮",
            shopping: "购物",
            entertainment: "娱乐",
            personal: "个人护理",
            frontLoaded: "前置以缓解月末压力",
            weekDistribution: "每周分配",
            week: "第周",
            accept: "接受计划",
            adjust: "调整类别"
        },
        
        commit: {
            title: "准备开始",
            decisions: "您的决定",
            focus: "重点：",
            saving: "储蓄：",
            extraPayments: "额外支付高息债务",
            week1Focus: "第一周重点",
            watchFor: "注意",
            socialSpike: "社交消费高峰",
            impulseWindow: "冲动窗口",
            start: "开始我的预算",
            adjustMore: "调整更多"
        }
    },
    
    messages: {
        confidence: {
            high: "高置信度",
            medium: "中置信度",
            low: "低置信度"
        },
        
        prefill: {
            whatWeKnow: "我们认为我们知道的",
            because: "因为：",
            detectedPattern: "从存款模式检测",
            conservativeEstimate: "保守估计",
            basedOnProfile: "基于档案",
            noEmergency: "未检测到应急缓冲",
            highInterest: "检测到高息费用",
            tightCash: "发薪前现金紧张模式",
            detectedRecurring: "检测到周期性",
            variableIncome: "波动收入的保守估计",
            last90Days: "基于过去90天平均",
            lifeEvent: "为近期变动调整",
            categories: "个有过往活动的类别"
        },
        
        decisionReceipt: {
            usingBaseline: "我们将使用",
            asBaseline: "作为您的基准"
        },
        
        coach: {
            everyDollar: "每一元储蓄都是迈向安全的一步",
            highestFirst: "先关注最高利率以获得最大影响",
            frontLoading: "前置帮助避免月末紧缩",
            qualityOverQuantity: "质量胜于数量",
            timeSaved: "节省的时间就是赚到的钱",
            suggestFree: "也建议免费活动",
            lessIsMore: "少即是多，永远如此",
            consistency: "一致性是关键",
            smallSteps: "小步骤，大影响",
            trackSplurges: "追踪您计划的挥霍",
            findAlternatives: "寻找高效的替代方案",
            planGroup: "明智地计划团体活动",
            stayMinimal: "保持极简，保持专注",
            startStrong: "强势开始，保持灵活",
            maintainRhythm: "保持您的节奏",
            startAwareness: "从意识开始"
        }
    },
    
    buttons: {
        continue: "继续",
        next: "下一步 →",
        back: "← 返回",
        skip: "跳过",
        confirm: "确认",
        accept: "接受",
        adjust: "调整",
        start: "开始",
        edit: "编辑",
        save: "保存",
        cancel: "取消"
    }
};