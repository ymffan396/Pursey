import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const days = [
  { date: '07 / 12', weekday: '周日', rows: [['餐饮 · 和朋友喝咖啡', '- ¥ 58.00'], ['交通 · 地铁', '- ¥ 4.00']], total: '当日支出 ¥ 62.00' },
  { date: '07 / 11', weekday: '周六', rows: [['工资', '+ ¥ 8,000.00'], ['购物 · 日用品', '- ¥ 46.50']], total: '收入 ¥ 8,000.00 · 支出 ¥ 46.50' },
];

export default function HomeScreen() {
  return <SafeAreaView style={s.screen}>
    <View style={s.header}><Text style={s.kicker}>VIBEWALLET</Text><Text style={s.title}>2026 年 7 月</Text><Text style={s.subtitle}>慢慢看懂自己的钱</Text></View>
    <View style={s.summary}><Text style={s.label}>本月结余</Text><Text style={s.balance}>¥ 3,248.50</Text><View style={s.line} /><View style={s.summaryRows}><View><Text style={s.label}>收入</Text><Text style={s.number}>¥ 8,000.00</Text></View><View><Text style={s.label}>支出</Text><Text style={s.number}>¥ 4,751.50</Text></View></View></View>
    <Text style={s.section}>本月账本</Text><View style={s.receipt}>{days.map((day) => <View key={day.date} style={s.day}><View style={s.dayHead}><Text style={s.date}>{day.date}</Text><Text style={s.weekday}>{day.weekday}</Text></View>{day.rows.map(([name, amount]) => <View key={name} style={s.row}><Text style={s.rowName}>{name}</Text><Text style={amount.startsWith('+') ? s.income : s.expense}>{amount}</Text></View>)}<Text style={s.total}>{day.total}</Text></View>)}</View>
    <TouchableOpacity style={s.fab}><Text style={s.fabText}>＋</Text></TouchableOpacity>
  </SafeAreaView>;
}

const s = StyleSheet.create({ screen:{flex:1,backgroundColor:'#F6F5F2',paddingHorizontal:16},header:{paddingTop:24,marginBottom:28},kicker:{fontSize:12,fontWeight:'700',letterSpacing:1.5,color:'#888'},title:{fontSize:36,fontWeight:'900',letterSpacing:-1,color:'#000',marginTop:8},subtitle:{fontSize:14,color:'#666',marginTop:8},summary:{backgroundColor:'#fff',borderColor:'#EFEFEF',borderWidth:1,borderRadius:28,padding:20,marginBottom:28},label:{fontSize:12,fontWeight:'600',color:'#888'},balance:{fontSize:34,fontWeight:'900',color:'#000',marginTop:6},line:{height:1,backgroundColor:'#EFEFEF',marginVertical:18},summaryRows:{flexDirection:'row',gap:52},number:{fontSize:15,fontWeight:'700',color:'#000',marginTop:6},section:{fontSize:22,fontWeight:'800',color:'#000',marginBottom:12},receipt:{backgroundColor:'#fff',borderColor:'#EFEFEF',borderWidth:1,borderRadius:28,paddingHorizontal:20},day:{paddingVertical:18,borderBottomColor:'#EFEFEF',borderBottomWidth:1},dayHead:{flexDirection:'row',gap:8,alignItems:'baseline',marginBottom:12},date:{fontSize:16,fontWeight:'800'},weekday:{fontSize:12,color:'#888'},row:{flexDirection:'row',justifyContent:'space-between',paddingVertical:7},rowName:{fontSize:14,color:'#666'},income:{fontSize:14,fontWeight:'700',color:'#1E5631'},expense:{fontSize:14,fontWeight:'700',color:'#000'},total:{fontSize:12,color:'#888',marginTop:9},fab:{position:'absolute',right:24,bottom:24,width:56,height:56,borderRadius:28,backgroundColor:'#000',alignItems:'center',justifyContent:'center'},fabText:{fontSize:28,color:'#fff',fontWeight:'300'} });
